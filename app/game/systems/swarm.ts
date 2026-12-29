import type { EnemySnapshot, LevelDefinition, QualityLevel, SpawnDef, TankSnapshot, TuningConfig, Vec2 } from '../types'
import type { SeededRng } from '../rng'

export type SwarmSpawnDef = Extract<SpawnDef, { type: 'swarm' }>
export type SwarmEnemy = EnemySnapshot & {
  contactCooldownTicks: number
  attackCooldownTicks: number
}

export type SwarmTarget = Pick<TankSnapshot, 'participantId' | 'role' | 'x' | 'z' | 'alive'>

export type SwarmCallbacks = {
  damageTank(participantId: string, damage: number, sourceId?: string): void
  fireEnemyProjectile(enemy: SwarmEnemy, targetParticipantId: string): void
  enemyAttack?: (enemy: SwarmEnemy, attack: 'contact' | 'projectile') => void
}

function skitterSpawnPosition(rng: SeededRng, arena: { width: number; depth: number }): Vec2 {
  const pad = 2
  const minX = -arena.width / 2 + pad
  const maxX = arena.width / 2 - pad
  const minZ = -arena.depth / 2 + pad
  const maxZ = arena.depth / 2 - pad
  const edge = rng.int(0, 4)
  const t = rng.nextFloat()
  if (edge === 0) return { x: minX + (maxX - minX) * t, z: minZ }
  if (edge === 1) return { x: minX + (maxX - minX) * t, z: maxZ }
  if (edge === 2) return { x: minX, z: minZ + (maxZ - minZ) * t }
  return { x: maxX, z: minZ + (maxZ - minZ) * t }
}

function perchSpawnPosition(rng: SeededRng, arena: { width: number; depth: number }): Vec2 {
  const halfW = arena.width / 2
  const halfD = arena.depth / 2
  const padX = Math.min(10, Math.max(1, arena.width / 5))
  const padZ = Math.min(10, Math.max(1, arena.depth / 5))
  const points: Vec2[] = [
    { x: -halfW + padX, z: -halfD + padZ },
    { x: halfW - padX, z: -halfD + padZ },
    { x: -halfW + padX, z: halfD - padZ },
    { x: halfW - padX, z: halfD - padZ },
  ]
  return points[rng.int(0, points.length)]!
}

function nearestLivingTarget(tanks: SwarmTarget[], enemy: SwarmEnemy): SwarmTarget | null {
  let best: SwarmTarget | null = null
  let bestDistance = Number.POSITIVE_INFINITY
  for (const tank of tanks) {
    if (!tank.alive) continue
    const distance = Math.hypot(tank.x - enemy.x, tank.z - enemy.z)
    if (distance < bestDistance || (distance === bestDistance && best && tank.participantId < best.participantId)) {
      best = tank
      bestDistance = distance
    }
  }
  return best
}

export class SwarmDirector {
  private remaining: { skitter: number; perch: number }
  private spawnTimerTicks = 0
  private nextEnemyNumber = 1

  constructor(
    private readonly spawn: SwarmSpawnDef,
    private readonly quality: QualityLevel,
  ) {
    this.remaining = {
      skitter: spawn.quotaByKind.skitter,
      perch: spawn.quotaByKind.perch,
    }
  }

  get remainingTotal(): number {
    return this.remaining.skitter + this.remaining.perch
  }

  private get activeCap(): number {
    return this.quality === 'low' ? this.spawn.activeCap.low : this.spawn.activeCap.high
  }

  stepSpawn(args: {
    enemies: SwarmEnemy[]
    rng: SeededRng
    level: LevelDefinition
    tuning: TuningConfig
  }): void {
    if (this.remainingTotal <= 0) return
    if (this.spawnTimerTicks > 0) {
      this.spawnTimerTicks -= 1
      if (this.spawnTimerTicks > 0) return
    }
    if (args.enemies.length >= this.activeCap) return
    args.enemies.push(this.createEnemy(args.rng, args.level, args.tuning))
    this.spawnTimerTicks = this.spawn.spawnIntervalTicks
  }

  private createEnemy(rng: SeededRng, level: LevelDefinition, tuning: TuningConfig): SwarmEnemy {
    const total = this.remainingTotal
    const pick = rng.int(0, total)
    const kind: 'skitter' | 'perch' = pick < this.remaining.skitter ? 'skitter' : 'perch'
    this.remaining[kind] -= 1
    const volatile = rng.nextFloat() < this.spawn.volatileChance
    const position = kind === 'skitter'
      ? skitterSpawnPosition(rng, level.arena)
      : perchSpawnPosition(rng, level.arena)
    const stats = kind === 'skitter' ? tuning.swarm.skitter : tuning.swarm.perch
    const id = `e-${String(this.nextEnemyNumber).padStart(4, '0')}`
    this.nextEnemyNumber += 1
    return {
      id,
      kind,
      x: position.x,
      z: position.z,
      aimRadius: stats.aimRadius,
      aimHeight: stats.aimHeight,
      hp: stats.hp,
      maxHp: stats.hp,
      alive: true,
      volatile,
      contactCooldownTicks: 0,
      attackCooldownTicks: 0,
    }
  }

  updateEnemies(args: {
    enemies: SwarmEnemy[]
    tanks: SwarmTarget[]
    dt: number
    tuning: TuningConfig
    callbacks: SwarmCallbacks
  }): void {
    const { enemies, tanks, dt, tuning, callbacks } = args
    for (const enemy of enemies) {
      if (!enemy.alive) continue
      if (enemy.kind === 'skitter') {
        if (enemy.contactCooldownTicks > 0) enemy.contactCooldownTicks -= 1
        const target = nearestLivingTarget(tanks, enemy)
        if (!target) continue
        const dx = target.x - enemy.x
        const dz = target.z - enemy.z
        const distance = Math.hypot(dx, dz)
        const contactRange = tuning.tank.radius + tuning.swarm.skitter.radius + 0.3
        if (distance > contactRange) {
          const step = Math.min(tuning.swarm.skitter.speed * dt, distance - contactRange)
          if (distance > 0 && step > 0) {
            enemy.x += (dx / distance) * step
            enemy.z += (dz / distance) * step
          }
        } else if (enemy.contactCooldownTicks <= 0) {
          callbacks.enemyAttack?.(enemy, 'contact')
          callbacks.damageTank(target.participantId, tuning.swarm.skitter.contactDamage, enemy.id)
          enemy.contactCooldownTicks = tuning.swarm.skitter.contactCooldownTicks
        }
      } else {
        if (enemy.attackCooldownTicks > 0) enemy.attackCooldownTicks -= 1
        const target = nearestLivingTarget(tanks, enemy)
        if (!target) continue
        const distance = Math.hypot(target.x - enemy.x, target.z - enemy.z)
        if (enemy.attackCooldownTicks <= 0 && distance <= tuning.swarm.perch.attackRange) {
          callbacks.enemyAttack?.(enemy, 'projectile')
          callbacks.fireEnemyProjectile(enemy, target.participantId)
          enemy.attackCooldownTicks = tuning.swarm.perch.attackIntervalTicks
        }
      }
    }
  }
}

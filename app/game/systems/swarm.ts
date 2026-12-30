import type { EnemySnapshot, LevelDefinition, QualityLevel, SpawnDef, TankSnapshot, TuningConfig, Vec2 } from '../types'
import type { SeededRng } from '../rng'
import { boxOverlap, clampBoxToArena, resolveBoxRects, separateBoxFromBox, separateBoxesEqually, steerAroundRects } from './collision'
import type { RectBlocker } from './collision'

export type SwarmSpawnDef = Extract<SpawnDef, { type: 'swarm' }>
export type SwarmEnemy = EnemySnapshot & {
  heading: number
  contactCooldownTicks: number
  attackCooldownTicks: number
  patrolTarget: Vec2 | null
}

export type SwarmTarget = Pick<TankSnapshot, 'participantId' | 'role' | 'x' | 'z' | 'heading' | 'alive'>

const CONTACT_GAP = 0.1
const CONTACT_EPSILON = 1e-4

function clamp(value: number, min: number, max: number): number {
  if (min > max) return (min + max) / 2
  return Math.max(min, Math.min(max, value))
}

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

function hashUnit(text: string): number {
  let hash = 2166136261
  for (const character of text) {
    hash = Math.imul(hash ^ character.charCodeAt(0), 16777619) >>> 0
  }
  return hash / 4294967296
}

function perchSpawnPosition(rng: SeededRng, arena: { width: number; depth: number }, id: string, existing: readonly SwarmEnemy[] = []): Vec2 {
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
  const livePerches = existing.filter((enemy) => enemy.alive && enemy.kind === 'perch')
  const available = points.filter((point) => livePerches.every((enemy) => Math.hypot(enemy.x - point.x, enemy.z - point.z) >= 8))
  const point = (available.length > 0 ? available : points)[rng.int(0, (available.length > 0 ? available : points).length)]!
  const angle = hashUnit(`${id}:angle`) * Math.PI * 2
  const radius = 1.5 + hashUnit(`${id}:radius`) * 2.5
  const limitX = Math.max(1, halfW - 1)
  const limitZ = Math.max(1, halfD - 1)
  return {
    x: Math.max(-limitX, Math.min(limitX, point.x + Math.cos(angle) * radius)),
    z: Math.max(-limitZ, Math.min(limitZ, point.z + Math.sin(angle) * radius)),
  }
}

function detourSideBias(id: string): number {
  let hash = 0
  for (const character of id) hash = (hash * 31 + character.charCodeAt(0)) >>> 0
  return hash % 2 === 0 ? 1 : -1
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
    args.enemies.push(this.createEnemy(args.rng, args.level, args.tuning, args.enemies))
    this.spawnTimerTicks = this.spawn.spawnIntervalTicks
  }

  private createEnemy(rng: SeededRng, level: LevelDefinition, tuning: TuningConfig, existing: readonly SwarmEnemy[]): SwarmEnemy {
    const total = this.remainingTotal
    const pick = rng.int(0, total)
    const kind: 'skitter' | 'perch' = pick < this.remaining.skitter ? 'skitter' : 'perch'
    this.remaining[kind] -= 1
    const volatile = rng.nextFloat() < this.spawn.volatileChance
    const id = `e-${String(this.nextEnemyNumber).padStart(4, '0')}`
    this.nextEnemyNumber += 1
    const position = kind === 'skitter'
      ? skitterSpawnPosition(rng, level.arena)
      : perchSpawnPosition(rng, level.arena, id, existing)
    const stats = kind === 'skitter' ? tuning.swarm.skitter : tuning.swarm.perch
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
      heading: 0,
      contactCooldownTicks: 0,
      attackCooldownTicks: 0,
      patrolTarget: kind === 'perch' ? {
        x: position.x * 0.35,
        z: position.z * 0.35,
      } : null,
    }
  }

  updateEnemies(args: {
    enemies: SwarmEnemy[]
    tanks: SwarmTarget[]
    dt: number
    tuning: TuningConfig
    arena: { width: number; depth: number }
    callbacks: SwarmCallbacks
    rectBlockers?: readonly RectBlocker[]
  }): void {
    const { enemies, tanks, dt, tuning, arena, callbacks } = args
    const rectBlockers = args.rectBlockers ?? []
    const tankShape = { halfWidth: tuning.tank.halfWidth, halfLength: tuning.tank.halfLength }
    const skitterShape = { halfWidth: tuning.swarm.skitter.halfWidth, halfLength: tuning.swarm.skitter.halfLength }
    const detourPadding = 0.75

    for (const enemy of enemies) {
      if (!enemy.alive) continue
      if (enemy.kind === 'skitter') {
        if (enemy.contactCooldownTicks > 0) enemy.contactCooldownTicks -= 1
        const target = nearestLivingTarget(tanks, enemy)
        if (!target) continue
        const overlap = boxOverlap(enemy, skitterShape, target, tankShape)
        if (overlap.overlap < -(CONTACT_GAP + CONTACT_EPSILON)) {
          const direction = steerAroundRects(
            { x: enemy.x, z: enemy.z },
            { x: target.x, z: target.z },
            rectBlockers,
            detourPadding,
            detourSideBias(enemy.id),
          )
          enemy.heading = Math.atan2(direction.x, -direction.z)
          const step = Math.min(tuning.swarm.skitter.speed * dt, -overlap.overlap - CONTACT_GAP)
          if (step > 0) {
            enemy.x += direction.x * step
            enemy.z += direction.z * step
          }
        } else if (enemy.contactCooldownTicks <= 0) {
          callbacks.enemyAttack?.(enemy, 'contact')
          callbacks.damageTank(target.participantId, tuning.swarm.skitter.contactDamage, enemy.id)
          enemy.contactCooldownTicks = tuning.swarm.skitter.contactCooldownTicks
        }
      } else {
        if (enemy.attackCooldownTicks > 0) enemy.attackCooldownTicks -= 1

        if (enemy.patrolTarget) {
          const patrolDx = enemy.patrolTarget.x - enemy.x
          const patrolDz = enemy.patrolTarget.z - enemy.z
          const patrolDistance = Math.hypot(patrolDx, patrolDz)
          if (patrolDistance > 1.5) {
            const patrolStep = Math.min(0.9 * dt, patrolDistance)
            enemy.x += patrolDx / patrolDistance * patrolStep
            enemy.z += patrolDz / patrolDistance * patrolStep
          } else {
            enemy.patrolTarget = {
              x: clamp(enemy.x * -0.25, -arena.width / 2 + 6, arena.width / 2 - 6),
              z: clamp(enemy.z * -0.25, -arena.depth / 2 + 6, arena.depth / 2 - 6),
            }
          }
        }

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

    const skitters = enemies.filter((enemy) => enemy.alive && enemy.kind === 'skitter')
    for (let pass = 0; pass < 2; pass += 1) {
      for (let i = 0; i < skitters.length; i += 1) {
        for (let j = i + 1; j < skitters.length; j += 1) {
          separateBoxesEqually(skitters[i]!, skitters[j]!, skitterShape)
        }
      }
      for (const enemy of skitters) {
        for (const tank of tanks) {
          if (!tank.alive) continue
          separateBoxFromBox(enemy, skitterShape, tank, tankShape)
        }
        if (rectBlockers.length > 0) resolveBoxRects(enemy, skitterShape, rectBlockers)
        clampBoxToArena(enemy, skitterShape, arena)
      }
    }
  }
}

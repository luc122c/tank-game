import type { EnemySnapshot, HazardSnapshot, SimEvent, TankSnapshot, TuningConfig, Vec2 } from '../types'
import type { SeededRng } from '../rng'
import { SIM_DT } from '../config'
import { clamp } from '../math'
import { resolveCircleRects, steerAroundRects } from './collision'
import type { RectBlocker } from './collision'

export const BOSS_KINDS = ['mini-boss', 'boss'] as const
export type BossKind = (typeof BOSS_KINDS)[number]

export const BOSS_ATTACK_NAMES = ['sweep', 'rubble', 'stomp', 'slam', 'barrage', 'crane-sweep'] as const
export type BossAttackName = (typeof BOSS_ATTACK_NAMES)[number]

export type BossUpdateArgs = {
  tanks: TankSnapshot[]
  arena: { width: number; depth: number }
  rng: SeededRng
  events: SimEvent[]
  damageTank(participantId: string, damage: number, sourceId?: string): void
  rectBlockers?: readonly RectBlocker[]
}

type ActiveAttack = {
  name: BossAttackName
  ticksLeft: number
  hazards: HazardSnapshot[]
  damage: number
}

const MINIMUM_WINDUP_TICKS = 45
const TARGET_HOLD_TICKS = 90
const TARGET_SWITCH_MARGIN = 4
const ORBIT_BLOCKED_FLIP_TICKS = 18
const BOSS_BUILDING_RADIUS = 1.5

function wrapAngle(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle))
}

export class BossDirector {
  readonly id: string
  readonly kind: BossKind
  x: number
  z: number
  readonly aimRadius: number
  readonly aimHeight: number
  readonly maxHp: number
  hp: number
  heading: number
  alive = true
  private readonly tuning: TuningConfig
  private phaseTwo = false
  private staggerTicks = 0
  private cooldownTicks = 0
  private attackIndex = 0
  private attack: ActiveAttack | null = null
  private nextHazardNumber = 1
  private orbitDirection: 1 | -1
  private orbitBlockedTicks = 0
  private targetParticipantId: string | null = null
  private targetHoldTicks = 0

  constructor(args: { id: string; kind: BossKind; hp: number; start: Vec2; tuning: TuningConfig }) {
    this.id = args.id
    this.kind = args.kind
    this.x = args.start.x
    this.z = args.start.z
    this.heading = Math.atan2(-args.start.x, args.start.z)
    this.maxHp = args.hp
    this.hp = args.hp
    this.tuning = args.tuning
    this.aimRadius = args.kind === 'boss' ? args.tuning.boss.aimRadius : args.tuning.miniBoss.aimRadius
    this.aimHeight = args.kind === 'boss' ? args.tuning.boss.aimHeight : args.tuning.miniBoss.aimHeight
    this.orbitDirection = args.kind === 'mini-boss' ? 1 : -1
  }

  get currentTargetId(): string | null {
    return this.targetParticipantId
  }

  get currentAttack(): BossAttackName | null {
    return this.attack?.name ?? null
  }

  get isPhaseTwo(): boolean {
    return this.phaseTwo
  }

  get hazardSnapshots(): HazardSnapshot[] {
    return this.attack ? this.attack.hazards.map((hazard) => ({ ...hazard })) : []
  }

  snapshot(): EnemySnapshot {
    return {
      id: this.id,
      kind: this.kind,
      x: this.x,
      z: this.z,
      heading: this.heading,
      aimRadius: this.aimRadius,
      aimHeight: this.aimHeight,
      hp: this.hp,
      maxHp: this.maxHp,
      alive: this.alive,
      volatile: false,
    }
  }

  applyDamage(amount: number): void {
    if (!this.alive || amount <= 0) return
    this.hp = Math.max(0, this.hp - amount)
    if (this.hp <= 0) {
      this.alive = false
      this.attack = null
    }
  }

  stagger(ticks: number): void {
    if (!this.alive || ticks <= 0) return
    this.attack = null
    this.staggerTicks = Math.max(this.staggerTicks, ticks)
  }

  enterPhaseTwo(): void {
    this.phaseTwo = true
  }

  private intervalTicks(): number {
    if (this.kind === 'boss') {
      const base = this.tuning.boss.attackIntervalTicks
      if (this.phaseTwo) {
        return Math.max(MINIMUM_WINDUP_TICKS, Math.round(base * this.tuning.boss.phase2IntervalMultiplier))
      }
      return base
    }
    return this.tuning.miniBoss.attackIntervalTicks
  }

  private selectTarget(tanks: TankSnapshot[]): TankSnapshot | null {
    let current: TankSnapshot | null = null
    let currentDistance = Number.POSITIVE_INFINITY
    let nearest: TankSnapshot | null = null
    let nearestDistance = Number.POSITIVE_INFINITY
    for (const tank of tanks) {
      if (!tank.alive) continue
      const distance = Math.hypot(tank.x - this.x, tank.z - this.z)
      if (tank.participantId === this.targetParticipantId && distance < currentDistance) {
        current = tank
        currentDistance = distance
      }
      if (
        distance < nearestDistance
        || (distance === nearestDistance && nearest && tank.participantId < nearest.participantId)
      ) {
        nearest = tank
        nearestDistance = distance
      }
    }
    if (!current) {
      this.targetParticipantId = nearest?.participantId ?? null
      this.targetHoldTicks = 0
      return nearest
    }
    this.targetHoldTicks = Math.min(TARGET_HOLD_TICKS, this.targetHoldTicks + 1)
    if (
      nearest
      && nearest.participantId !== current.participantId
      && this.targetHoldTicks >= TARGET_HOLD_TICKS
      && nearestDistance + TARGET_SWITCH_MARGIN < currentDistance
    ) {
      this.targetParticipantId = nearest.participantId
      this.targetHoldTicks = 0
      return nearest
    }
    return current
  }

  private faceTarget(target: TankSnapshot): void {
    const dx = target.x - this.x
    const dz = target.z - this.z
    if (Math.hypot(dx, dz) <= 1e-6) return
    const desired = Math.atan2(dx, -dz)
    const turnRate = this.kind === 'boss' ? this.tuning.boss.turnRateRad : this.tuning.miniBoss.turnRateRad
    const maxTurn = Math.max(0, turnRate) * SIM_DT
    const delta = wrapAngle(desired - this.heading)
    this.heading = wrapAngle(this.heading + clamp(delta, -maxTurn, maxTurn))
  }

  private moveTowardTarget(
    target: TankSnapshot,
    arena: { width: number; depth: number },
    rectBlockers: readonly RectBlocker[],
  ): void {
    const targetDistance = Math.hypot(target.x - this.x, target.z - this.z)
    if (targetDistance <= 0) return

    // Keep a stand-off distance so the walker advances around the fight but never parks on a tank.
    const standoff = this.aimRadius + 3.5
    const speed = this.kind === 'boss' ? this.tuning.boss.moveSpeed : this.tuning.miniBoss.moveSpeed
    const maxStep = Math.max(0, speed) * SIM_DT
    if (maxStep <= 0) return
    const limitX = Math.max(0, arena.width / 2 - this.aimRadius)
    const limitZ = Math.max(0, arena.depth / 2 - this.aimRadius)
    const dx = target.x - this.x
    const dz = target.z - this.z

    if (targetDistance > standoff + 1) {
      const approachStep = Math.min(maxStep, targetDistance - standoff)
      const direction = steerAroundRects(
        { x: this.x, z: this.z },
        { x: target.x, z: target.z },
        rectBlockers,
        1.2,
        this.orbitDirection,
      )
      const point = {
        x: clamp(this.x + direction.x * approachStep, -limitX, limitX),
        z: clamp(this.z + direction.z * approachStep, -limitZ, limitZ),
      }
      resolveCircleRects(point, BOSS_BUILDING_RADIUS, rectBlockers)
      this.x = clamp(point.x, -limitX, limitX)
      this.z = clamp(point.z, -limitZ, limitZ)
      this.orbitBlockedTicks = 0
      return
    }

    // At stand-off, orbit tangentially around the target while correcting back to the ring.
    const toBossX = this.x - target.x
    const toBossZ = this.z - target.z
    const distance = Math.max(1e-6, Math.hypot(toBossX, toBossZ))
    const nx = toBossX / distance
    const nz = toBossZ / distance
    const radialStep = clamp(standoff - distance, -maxStep, maxStep)
    const orbitStep = maxStep * 0.72
    const attempt = (direction: 1 | -1) => {
      const tangentX = -nz * direction
      const tangentZ = nx * direction
      const point = {
        x: clamp(this.x + tangentX * orbitStep + nx * radialStep, -limitX, limitX),
        z: clamp(this.z + tangentZ * orbitStep + nz * radialStep, -limitZ, limitZ),
      }
      resolveCircleRects(point, BOSS_BUILDING_RADIUS, rectBlockers)
      point.x = clamp(point.x, -limitX, limitX)
      point.z = clamp(point.z, -limitZ, limitZ)
      return { x: point.x, z: point.z, moved: Math.hypot(point.x - this.x, point.z - this.z) }
    }
    let candidate = attempt(this.orbitDirection)
    if (candidate.moved < orbitStep * 0.3) {
      this.orbitBlockedTicks += 1
      if (this.orbitBlockedTicks >= ORBIT_BLOCKED_FLIP_TICKS) {
        this.orbitDirection = this.orbitDirection === 1 ? -1 : 1
        this.orbitBlockedTicks = 0
        candidate = attempt(this.orbitDirection)
      }
    } else {
      this.orbitBlockedTicks = 0
    }
    this.x = candidate.x
    this.z = candidate.z
  }

  update(args: BossUpdateArgs): void {
    if (!this.alive) return
    if (this.staggerTicks > 0) {
      this.staggerTicks -= 1
      return
    }
    const target = this.selectTarget(args.tanks)
    if (target) {
      this.moveTowardTarget(target, args.arena, args.rectBlockers ?? [])
      this.faceTarget(target)
    }
    if (this.attack) {
      this.attack.ticksLeft -= 1
      if (this.attack.ticksLeft <= 0) this.resolveAttack(args)
      return
    }
    if (this.cooldownTicks > 0) {
      this.cooldownTicks -= 1
      return
    }
    const aliveTanks = args.tanks.filter((tank) => tank.alive)
    if (aliveTanks.length === 0) return
    const anchor = aliveTanks[args.rng.int(0, aliveTanks.length)]!
    this.startAttack(anchor, args)
  }

  private circle(x: number, z: number, radius: number): HazardSnapshot {
    const id = `bh-${String(this.nextHazardNumber++).padStart(4, '0')}`
    return { id, shape: 'circle', x, z, radius }
  }

  private cluster(
    anchorX: number,
    anchorZ: number,
    count: number,
    radius: number,
    spread: number,
    args: BossUpdateArgs,
  ): HazardSnapshot[] {
    const hazards: HazardSnapshot[] = [this.circle(anchorX, anchorZ, radius)]
    for (let index = 1; index < count; index += 1) {
      const angle = args.rng.nextFloat() * Math.PI * 2
      const distance = spread * (0.35 + args.rng.nextFloat() * 0.65)
      const x = clamp(anchorX + Math.cos(angle) * distance, -args.arena.width / 2, args.arena.width / 2)
      const z = clamp(anchorZ + Math.sin(angle) * distance, -args.arena.depth / 2, args.arena.depth / 2)
      hazards.push(this.circle(x, z, radius))
    }
    return hazards
  }

  private startAttack(anchor: TankSnapshot, args: BossUpdateArgs): void {
    const tuning = this.tuning
    if (this.kind === 'mini-boss') {
      const names: BossAttackName[] = ['sweep', 'rubble', 'stomp']
      const name = names[this.attackIndex % names.length]!
      this.attackIndex += 1
      if (name === 'sweep') {
        const spec = tuning.miniBoss.sweep
        this.attack = {
          name,
          ticksLeft: Math.max(MINIMUM_WINDUP_TICKS, spec.windupTicks),
          hazards: [this.circle(anchor.x, anchor.z, spec.radius)],
          damage: spec.damage,
        }
      } else if (name === 'rubble') {
        const spec = tuning.miniBoss.rubble
        this.attack = {
          name,
          ticksLeft: Math.max(MINIMUM_WINDUP_TICKS, spec.windupTicks),
          hazards: this.cluster(anchor.x, anchor.z, spec.circles, spec.radius, spec.spread, args),
          damage: spec.damage,
        }
      } else {
        const spec = tuning.miniBoss.stomp
        this.attack = {
          name,
          ticksLeft: Math.max(MINIMUM_WINDUP_TICKS, spec.windupTicks),
          hazards: [this.circle(anchor.x, anchor.z, spec.radius)],
          damage: spec.damage,
        }
      }
      this.announceAttack(args)
      return
    }

    const names: BossAttackName[] = ['slam', 'barrage', 'crane-sweep']
    const name = names[this.attackIndex % names.length]!
    this.attackIndex += 1
    if (name === 'slam') {
      const spec = tuning.boss.slam
      this.attack = {
        name,
        ticksLeft: Math.max(MINIMUM_WINDUP_TICKS, spec.windupTicks),
        hazards: [this.circle(anchor.x, anchor.z, spec.radius)],
        damage: spec.damage,
      }
    } else if (name === 'barrage') {
      const spec = tuning.boss.barrage
      const circles = spec.circles + (this.phaseTwo ? tuning.boss.phase2ExtraCircles : 0)
      this.attack = {
        name,
        ticksLeft: Math.max(MINIMUM_WINDUP_TICKS, spec.windupTicks),
        hazards: this.cluster(anchor.x, anchor.z, circles, spec.radius, spec.spread, args),
        damage: spec.damage,
      }
    } else {
      const spec = tuning.boss.sweep
      this.attack = {
        name,
        ticksLeft: Math.max(MINIMUM_WINDUP_TICKS, spec.windupTicks),
        hazards: [this.circle(anchor.x, anchor.z, spec.halfWidth)],
        damage: spec.damage,
      }
    }
    this.announceAttack(args)
  }

  private announceAttack(args: BossUpdateArgs): void {
    if (!this.attack) return
    args.events.push({
      type: 'enemy-attack',
      id: this.id,
      attack: this.attack.name,
      durationTicks: this.attack.ticksLeft,
    })
  }

  private resolveAttack(args: BossUpdateArgs): void {
    const attack = this.attack
    if (!attack) return
    const hit = new Set<string>()
    for (const hazard of attack.hazards) {
      args.events.push({ type: 'explosion', x: hazard.x, y: 1, z: hazard.z, radius: hazard.radius })
      for (const tank of args.tanks) {
        if (!tank.alive) continue
        if (Math.hypot(tank.x - hazard.x, tank.z - hazard.z) <= hazard.radius) {
          hit.add(tank.participantId)
        }
      }
    }
    for (const participantId of hit) {
      args.damageTank(participantId, attack.damage, this.id)
    }
    this.attack = null
    this.cooldownTicks = this.intervalTicks()
  }
}

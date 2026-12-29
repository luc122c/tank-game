import { wrapAngleRad } from './aiming'
import type { SeededRng } from './rng'
import type {
  BlockerDef,
  EnemySnapshot,
  EntityId,
  HazardSnapshot,
  InputCommand,
  TankSnapshot,
  TuningConfig,
  Vec2,
} from './types'

export type WingmanComputeArgs = {
  participantId: string
  tank: TankSnapshot
  player: TankSnapshot
  tanks: TankSnapshot[]
  enemies: EnemySnapshot[]
  hazards: HazardSnapshot[]
  arena: { width: number; depth: number }
  tick: number
  blockers?: readonly BlockerDef[]
}

type WingmanState = {
  targetId: EntityId | null
  lastSwitchTick: number
  lockId: EntityId | null
  lockSinceTick: number | null
}

function neutralCommand(): InputCommand {
  return { forward: false, reverse: false, left: false, right: false, fire: false, pause: false }
}

function clamp(value: number, min: number, max: number): number {
  if (min > max) return (min + max) / 2
  return Math.max(min, Math.min(max, value))
}

function normalize(x: number, z: number): { x: number; z: number } {
  const length = Math.hypot(x, z)
  if (length <= 1e-9) return { x: 0, z: -1 }
  return { x: x / length, z: z / length }
}

function isBossKind(enemy: EnemySnapshot): boolean {
  return enemy.kind === 'mini-boss' || enemy.kind === 'boss'
}

export class WingmanController {
  private readonly tuning: TuningConfig
  private readonly states = new Map<string, WingmanState>()

  constructor(opts: { tuning: TuningConfig; rng: SeededRng }) {
    this.tuning = opts.tuning
    // The shared SeededRng is accepted for future deterministic jitter; current rules need no randomness.
    void opts.rng
  }

  computeCommand(args: WingmanComputeArgs): InputCommand {
    const { participantId, tank, player, tanks, enemies, hazards, arena, tick } = args
    const blockers = args.blockers ?? []
    const tuning = this.tuning
    const state = this.stateFor(participantId)
    const command = neutralCommand()

    if (!tank.alive) {
      state.targetId = null
      state.lockId = null
      state.lockSinceTick = null
      return command
    }

    this.trackLock(state, tank.lockTargetId, tick)

    const hazard = this.currentHazard(tank, hazards)
    if (hazard) {
      const escape = this.hazardEscapeCommand(tank, hazard, arena, blockers)
      escape.fire = false
      return escape
    }

    const aliveEnemies = enemies.filter((enemy) => enemy.alive)
    if (aliveEnemies.length === 0) {
      state.targetId = null
      return this.formationCommand(tank, player, tanks, participantId, arena, blockers)
    }

    const target = this.chooseTarget(state, tank, aliveEnemies, tick)
    const dx = target.x - tank.x
    const dz = target.z - tank.z
    const rawDistance = Math.hypot(dx, dz)
    const direction = rawDistance > 1e-9
      ? this.avoidBlockers(tank, dx / rawDistance, dz / rawDistance, blockers)
      : { x: 0, z: -1 }
    const desiredHeading = Math.atan2(direction.x, -direction.z)
    const bearing = wrapAngleRad(desiredHeading - tank.heading)
    const turnThreshold = Math.max(0.01, 0.02 / Math.max(0.25, tuning.wingman.turnGain))

    if (bearing > turnThreshold) command.right = true
    else if (bearing < -turnThreshold) command.left = true

    if (Math.abs(bearing) <= 0.6) {
      if (rawDistance > tuning.wingman.stopDistance) command.forward = true
      else if (rawDistance < tuning.wingman.stopDistance * 0.55) command.reverse = true
    }

    command.fire = state.lockId !== null
      && state.lockSinceTick !== null
      && tick - state.lockSinceTick >= tuning.wingman.reactionTicks
    return command
  }

  private stateFor(participantId: string): WingmanState {
    let state = this.states.get(participantId)
    if (!state) {
      state = { targetId: null, lastSwitchTick: Number.NEGATIVE_INFINITY, lockId: null, lockSinceTick: null }
      this.states.set(participantId, state)
    }
    return state
  }

  private trackLock(state: WingmanState, lockId: EntityId | null, tick: number): void {
    if (lockId === null) {
      state.lockId = null
      state.lockSinceTick = null
      return
    }
    if (state.lockId !== lockId) {
      state.lockId = lockId
      state.lockSinceTick = tick
    }
  }

  private currentHazard(tank: TankSnapshot, hazards: HazardSnapshot[]): HazardSnapshot | null {
    let best: HazardSnapshot | null = null
    let bestDepth = 0
    for (const hazard of hazards) {
      if (hazard.shape !== 'circle') continue
      const distance = Math.hypot(tank.x - hazard.x, tank.z - hazard.z)
      const depth = hazard.radius + this.tuning.wingman.hazardMargin - distance
      if (depth > bestDepth || (depth === bestDepth && depth > 0 && best && hazard.id < best.id)) {
        best = hazard
        bestDepth = depth
      }
    }
    return bestDepth > 0 ? best : null
  }

  private hazardEscapeCommand(
    tank: TankSnapshot,
    hazard: HazardSnapshot,
    arena: { width: number; depth: number },
    blockers: readonly BlockerDef[],
  ): InputCommand {
    const command = neutralCommand()
    const tuning = this.tuning
    const awayX = tank.x - hazard.x
    const awayZ = tank.z - hazard.z
    const awayDistance = Math.hypot(awayX, awayZ)
    const escapeDirection = awayDistance > 1e-9
      ? { x: awayX / awayDistance, z: awayZ / awayDistance }
      : { x: 1, z: 0 }
    const escapeDistance = hazard.radius + tuning.wingman.hazardMargin + tuning.tank.halfWidth + 2
    let targetX = hazard.x + escapeDirection.x * escapeDistance
    let targetZ = hazard.z + escapeDirection.z * escapeDistance
    const margin = Math.min(tuning.wingman.edgeMargin, Math.min(arena.width, arena.depth) / 2)
    targetX = clamp(targetX, -arena.width / 2 + margin, arena.width / 2 - margin)
    targetZ = clamp(targetZ, -arena.depth / 2 + margin, arena.depth / 2 - margin)
    let dx = targetX - tank.x
    let dz = targetZ - tank.z
    if (Math.hypot(dx, dz) <= 1e-6) {
      dx = escapeDirection.x
      dz = escapeDirection.z
    }
    const escapeDir = normalize(dx, dz)
    const direction = this.avoidBlockers(tank, escapeDir.x, escapeDir.z, blockers)
    const desiredHeading = Math.atan2(direction.x, -direction.z)
    const bearing = wrapAngleRad(desiredHeading - tank.heading)
    const turnThreshold = Math.max(0.01, 0.02 / Math.max(0.25, tuning.wingman.turnGain))
    if (bearing > turnThreshold) command.right = true
    else if (bearing < -turnThreshold) command.left = true
    if (Math.abs(bearing) < 1.2) command.forward = true
    return command
  }

  private priorityTarget(tank: TankSnapshot, enemies: EnemySnapshot[]): EnemySnapshot {
    let best = enemies[0]!
    let bestTier = 9
    let bestDistance = Number.POSITIVE_INFINITY
    for (const enemy of enemies) {
      const tier = isBossKind(enemy) ? 0 : enemy.volatile ? 1 : 2
      const distance = Math.hypot(enemy.x - tank.x, enemy.z - tank.z)
      if (
        tier < bestTier
        || (tier === bestTier && (distance < bestDistance || (distance === bestDistance && enemy.id < best.id)))
      ) {
        best = enemy
        bestTier = tier
        bestDistance = distance
      }
    }
    return best
  }

  private chooseTarget(
    state: WingmanState,
    tank: TankSnapshot,
    aliveEnemies: EnemySnapshot[],
    tick: number,
  ): EnemySnapshot {
    const current = state.targetId !== null
      ? aliveEnemies.find((enemy) => enemy.id === state.targetId) ?? null
      : null
    if (current) {
      if (tick - state.lastSwitchTick < this.tuning.wingman.retargetTicks) return current
      const best = this.priorityTarget(tank, aliveEnemies)
      if (best.id !== current.id) {
        state.targetId = best.id
        state.lastSwitchTick = tick
        return best
      }
      return current
    }
    const best = this.priorityTarget(tank, aliveEnemies)
    state.targetId = best.id
    state.lastSwitchTick = tick
    return best
  }

  private formationSlot(
    tank: TankSnapshot,
    player: TankSnapshot,
    tanks: TankSnapshot[],
    participantId: string,
    arena: { width: number; depth: number },
    blockers: readonly BlockerDef[],
  ): Vec2 {
    const tuning = this.tuning
    const allyIndex = Math.max(0, tanks.filter((t) => t.role === 'ally').findIndex((t) => t.participantId === participantId))
    const offsets = tuning.wingman.formationOffsets
    const offset = offsets[allyIndex % offsets.length] ?? { x: 0, z: 4 }
    const cos = Math.cos(player.heading)
    const sin = Math.sin(player.heading)
    let x = player.x + offset.x * cos - offset.z * sin
    let z = player.z + offset.x * sin + offset.z * cos
    const margin = Math.min(tuning.wingman.edgeMargin, Math.min(arena.width, arena.depth) / 2)
    x = clamp(x, -arena.width / 2 + margin, arena.width / 2 - margin)
    z = clamp(z, -arena.depth / 2 + margin, arena.depth / 2 - margin)

    for (const blocker of blockers) {
      const minDistance = blocker.radius + tuning.tank.halfWidth + 0.5
      let dx = x - blocker.x
      let dz = z - blocker.z
      const distance = Math.hypot(dx, dz)
      if (distance >= minDistance) continue
      if (distance > 1e-9) {
        dx /= distance
        dz /= distance
      } else {
        dx = 1
        dz = 0
      }
      x = blocker.x + dx * minDistance
      z = blocker.z + dz * minDistance
    }

    const separation = tuning.wingman.separation
    for (const other of tanks) {
      if (other.participantId === participantId || other.participantId === tank.participantId) continue
      let dx = x - other.x
      let dz = z - other.z
      const distance = Math.hypot(dx, dz)
      if (distance >= separation) continue
      if (distance > 1e-9) {
        dx /= distance
        dz /= distance
      } else {
        dx = 1
        dz = 0
      }
      x = other.x + dx * separation
      z = other.z + dz * separation
    }
    return { x, z }
  }

  private formationCommand(
    tank: TankSnapshot,
    player: TankSnapshot,
    tanks: TankSnapshot[],
    participantId: string,
    arena: { width: number; depth: number },
    blockers: readonly BlockerDef[],
  ): InputCommand {
    const command = neutralCommand()
    const tuning = this.tuning
    const slot = this.formationSlot(tank, player, tanks, participantId, arena, blockers)
    const dx = slot.x - tank.x
    const dz = slot.z - tank.z
    const distance = Math.hypot(dx, dz)
    const turnThreshold = Math.max(0.01, 0.02 / Math.max(0.25, tuning.wingman.turnGain))

    if (distance <= 0.75) {
      const bearing = wrapAngleRad(player.heading - tank.heading)
      if (bearing > turnThreshold) command.right = true
      else if (bearing < -turnThreshold) command.left = true
      return command
    }

    const slotDir = normalize(dx, dz)
    const direction = this.avoidBlockers(tank, slotDir.x, slotDir.z, blockers)
    const desiredHeading = Math.atan2(direction.x, -direction.z)
    const bearing = wrapAngleRad(desiredHeading - tank.heading)
    if (bearing > turnThreshold) command.right = true
    else if (bearing < -turnThreshold) command.left = true
    if (Math.abs(bearing) <= 0.6) command.forward = true
    return command
  }

  private avoidBlockers(
    tank: TankSnapshot,
    dirX: number,
    dirZ: number,
    blockers: readonly BlockerDef[],
  ): { x: number; z: number } {
    let adjX = dirX
    let adjZ = dirZ
    for (const blocker of blockers) {
      const toX = blocker.x - tank.x
      const toZ = blocker.z - tank.z
      const forward = toX * dirX + toZ * dirZ
      if (forward <= 0 || forward > 8) continue
      const cross = dirX * toZ - dirZ * toX
      const perpendicularDistance = Math.abs(cross)
      const clearance = blocker.radius + this.tuning.tank.halfWidth + 0.8
      if (perpendicularDistance >= clearance) continue
      const strength = (1 - perpendicularDistance / clearance) * 2
      const leftX = dirZ
      const leftZ = -dirX
      if (cross >= 0) {
        adjX += leftX * strength
        adjZ += leftZ * strength
      } else {
        adjX -= leftX * strength
        adjZ -= leftZ * strength
      }
    }
    return normalize(adjX, adjZ)
  }
}

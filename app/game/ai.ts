import { wrapAngleRad } from './aiming'
import { clamp } from './math'
import type { SeededRng } from './rng'
import { resolveCircleRects, steerAroundRects } from './systems/collision'
import type { RectBlocker } from './systems/collision'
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
  rectBlockers?: readonly RectBlocker[]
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
    const rectBlockers = args.rectBlockers ?? []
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
    const allyIndex = Math.max(0, tanks.filter((t) => t.role === 'ally').findIndex((t) => t.participantId === participantId))
    const sideBias = allyIndex % 2 === 0 ? 1 : -1
    const rectSteerPadding = 1.2
    const steerAim = (aimX: number, aimZ: number) => {
      const direction = steerAroundRects(
        { x: tank.x, z: tank.z },
        { x: aimX, z: aimZ },
        rectBlockers,
        rectSteerPadding,
        sideBias,
      )
      const aimed = normalize(direction.x, direction.z)
      return this.avoidPlayerDirection(aimed.x, aimed.z, tank, player, sideBias)
    }

    const hazard = this.currentHazard(tank, hazards)
    if (hazard) {
      const escape = this.hazardEscapeCommand(tank, hazard, player, arena, blockers, rectBlockers, sideBias)
      escape.fire = false
      return escape
    }

    const aliveEnemies = enemies.filter((enemy) => enemy.alive)
    if (aliveEnemies.length === 0) {
      state.targetId = null
      return this.formationCommand(tank, player, tanks, participantId, arena, blockers, rectBlockers, sideBias)
    }

    const target = this.chooseTarget(state, tank, aliveEnemies, tick, allyIndex)
    const dx = target.x - tank.x
    const dz = target.z - tank.z
    const rawDistance = Math.hypot(dx, dz)
    const bossStandoffBonus = isBossKind(target) ? 4 : 0
    const standoff = Math.max(tuning.wingman.stopDistance, target.aimRadius + 2.5 + bossStandoffBonus)
    const approachRange = standoff + 2.5
    const turnThreshold = Math.max(0.01, 0.02 / Math.max(0.25, tuning.wingman.turnGain))

    let desiredHeading: number
    if (rawDistance > approachRange) {
      // Far away: close the distance directly and keep the target in the gun corridor.
      const aimDir = rawDistance > 1e-9 ? steerAim(target.x, target.z) : { x: 0, z: -1 }
      const direction = this.avoidBlockers(tank, aimDir.x, aimDir.z, blockers)
      desiredHeading = Math.atan2(direction.x, -direction.z)
      const bearing = wrapAngleRad(desiredHeading - tank.heading)
      if (bearing > turnThreshold) command.right = true
      else if (bearing < -turnThreshold) command.left = true
      if (Math.abs(bearing) <= 0.6) command.forward = true
    } else {
      const slot = this.combatSlot(tank, player, tanks, participantId, target, allyIndex, standoff, arena, blockers, rectBlockers)
      const slotDx = slot.x - tank.x
      const slotDz = slot.z - tank.z
      const slotDistance = Math.hypot(slotDx, slotDz)
      if (slotDistance > 0.75) {
        // Near the fight, peel off toward this wingman's own flank slot instead of piling onto the target.
        const slotDir = steerAim(slot.x, slot.z)
        const direction = this.avoidBlockers(tank, slotDir.x, slotDir.z, blockers)
        desiredHeading = Math.atan2(direction.x, -direction.z)
        const bearing = wrapAngleRad(desiredHeading - tank.heading)
        if (bearing > turnThreshold) command.right = true
        else if (bearing < -turnThreshold) command.left = true
        if (Math.abs(bearing) <= 0.6) command.forward = true
      } else {
        // On station: face the target to hold the lock and fire; back away if the target gets too close.
        const targetDir = rawDistance > 1e-9 ? { x: dx / rawDistance, z: dz / rawDistance } : { x: 0, z: -1 }
        desiredHeading = Math.atan2(targetDir.x, -targetDir.z)
        const bearing = wrapAngleRad(desiredHeading - tank.heading)
        if (bearing > turnThreshold) command.right = true
        else if (bearing < -turnThreshold) command.left = true
        if (rawDistance < standoff * 0.55) command.reverse = true
      }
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
    player: TankSnapshot,
    arena: { width: number; depth: number },
    blockers: readonly BlockerDef[],
    rectBlockers: readonly RectBlocker[],
    sideBias: number,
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
    const detourDir = steerAroundRects(
      { x: tank.x, z: tank.z },
      { x: targetX, z: targetZ },
      rectBlockers,
      1.2,
      sideBias,
    )
    const detour = this.avoidPlayerDirection(detourDir.x, detourDir.z, tank, player, sideBias)
    const direction = this.avoidBlockers(tank, detour.x, detour.z, blockers)
    const desiredHeading = Math.atan2(direction.x, -direction.z)
    const bearing = wrapAngleRad(desiredHeading - tank.heading)
    const turnThreshold = Math.max(0.01, 0.02 / Math.max(0.25, tuning.wingman.turnGain))
    if (bearing > turnThreshold) command.right = true
    else if (bearing < -turnThreshold) command.left = true
    if (Math.abs(bearing) < 1.2) command.forward = true
    return command
  }

  private priorityTarget(tank: TankSnapshot, enemies: EnemySnapshot[], allyIndex: number): EnemySnapshot {
    let bestTier = 9
    for (const enemy of enemies) {
      const tier = isBossKind(enemy) ? 0 : enemy.volatile ? 1 : 2
      if (tier < bestTier) bestTier = tier
    }
    const candidates = enemies
      .filter((enemy) => (isBossKind(enemy) ? 0 : enemy.volatile ? 1 : 2) === bestTier)
      .sort((a, b) => {
        const distanceA = Math.hypot(a.x - tank.x, a.z - tank.z)
        const distanceB = Math.hypot(b.x - tank.x, b.z - tank.z)
        return distanceA - distanceB || a.id.localeCompare(b.id)
      })
    return candidates[allyIndex % candidates.length]!
  }

  private chooseTarget(
    state: WingmanState,
    tank: TankSnapshot,
    aliveEnemies: EnemySnapshot[],
    tick: number,
    allyIndex: number,
  ): EnemySnapshot {
    const current = state.targetId !== null
      ? aliveEnemies.find((enemy) => enemy.id === state.targetId) ?? null
      : null
    if (current) {
      if (tick - state.lastSwitchTick < this.tuning.wingman.retargetTicks) return current
      const best = this.priorityTarget(tank, aliveEnemies, allyIndex)
      if (best.id !== current.id) {
        state.targetId = best.id
        state.lastSwitchTick = tick
        return best
      }
      return current
    }
    const best = this.priorityTarget(tank, aliveEnemies, allyIndex)
    state.targetId = best.id
    state.lastSwitchTick = tick
    return best
  }

  private combatSlot(
    tank: TankSnapshot,
    player: TankSnapshot,
    tanks: readonly TankSnapshot[],
    participantId: string,
    target: EnemySnapshot,
    allyIndex: number,
    standoff: number,
    arena: { width: number; depth: number },
    blockers: readonly BlockerDef[],
    rectBlockers: readonly RectBlocker[],
  ): Vec2 {
    const slotOffsets = [0, -Math.PI / 2, Math.PI / 2]
    const offset = slotOffsets[allyIndex % slotOffsets.length] ?? 0
    let baseX = player.x - target.x
    let baseZ = player.z - target.z
    let baseDistance = Math.hypot(baseX, baseZ)
    if (baseDistance <= 1e-9) {
      baseX = tank.x - target.x
      baseZ = tank.z - target.z
      baseDistance = Math.hypot(baseX, baseZ)
    }
    const baseAngle = baseDistance > 1e-9 ? Math.atan2(baseZ, baseX) : Math.PI / 2
    const angle = baseAngle + offset
    let x = target.x + Math.cos(angle) * standoff
    let z = target.z + Math.sin(angle) * standoff
    const margin = Math.min(this.tuning.wingman.edgeMargin, Math.min(arena.width, arena.depth) / 2)
    x = clamp(x, -arena.width / 2 + margin, arena.width / 2 - margin)
    z = clamp(z, -arena.depth / 2 + margin, arena.depth / 2 - margin)
    for (const blocker of blockers) {
      const minDistance = blocker.radius + this.tuning.tank.halfWidth + 0.5
      let bx = x - blocker.x
      let bz = z - blocker.z
      const distance = Math.hypot(bx, bz)
      if (distance >= minDistance) continue
      if (distance > 1e-9) {
        bx /= distance
        bz /= distance
      } else {
        bx = 1
        bz = 0
      }
      x = blocker.x + bx * minDistance
      z = blocker.z + bz * minDistance
    }
    if (rectBlockers.length > 0) {
      const point = { x, z }
      resolveCircleRects(point, this.tuning.tank.halfWidth + 0.35, rectBlockers)
      x = clamp(point.x, -arena.width / 2 + margin, arena.width / 2 - margin)
      z = clamp(point.z, -arena.depth / 2 + margin, arena.depth / 2 - margin)
    }

    const playerDx = x - player.x
    const playerDz = z - player.z
    const playerDistance = Math.hypot(playerDx, playerDz)
    const playerClearance = this.tuning.tank.halfWidth + this.tuning.tank.halfLength + 2.5
    if (playerDistance < playerClearance) {
      if (playerDistance > 1e-6) {
        x = player.x + playerDx / playerDistance * playerClearance
        z = player.z + playerDz / playerDistance * playerClearance
      } else {
        x = player.x + ((allyIndex % 2 === 0 ? 1 : -1) * playerClearance)
        z = player.z
      }
      x = clamp(x, -arena.width / 2 + margin, arena.width / 2 - margin)
      z = clamp(z, -arena.depth / 2 + margin, arena.depth / 2 - margin)
    }

    for (const other of tanks) {
      if (
        other.alive
        && other.participantId !== participantId
        && other.participantId !== tank.participantId
        && other.role === 'ally'
      ) {
        let dx = x - other.x
        let dz = z - other.z
        const distance = Math.hypot(dx, dz)
        if (distance < this.tuning.wingman.separation) {
          if (distance > 1e-6) {
            dx /= distance
            dz /= distance
          } else {
            dx = allyIndex % 2 === 0 ? 1 : -1
            dz = 0
          }
          x = other.x + dx * this.tuning.wingman.separation
          z = other.z + dz * this.tuning.wingman.separation
          x = clamp(x, -arena.width / 2 + margin, arena.width / 2 - margin)
          z = clamp(z, -arena.depth / 2 + margin, arena.depth / 2 - margin)
        }
      }
    }

    if (isBossKind(target)) {
      let dx = x - target.x
      let dz = z - target.z
      const distance = Math.hypot(dx, dz)
      if (distance < standoff) {
        if (distance > 1e-6) {
          dx /= distance
          dz /= distance
        } else {
          dx = allyIndex % 2 === 0 ? 1 : -1
          dz = 0
        }
        x = target.x + dx * standoff
        z = target.z + dz * standoff
        x = clamp(x, -arena.width / 2 + margin, arena.width / 2 - margin)
        z = clamp(z, -arena.depth / 2 + margin, arena.depth / 2 - margin)
      }
    }

    for (const blocker of blockers) {
      const minDistance = blocker.radius + this.tuning.tank.halfWidth + 0.5
      let bx = x - blocker.x
      let bz = z - blocker.z
      const distance = Math.hypot(bx, bz)
      if (distance >= minDistance) continue
      if (distance > 1e-9) {
        bx /= distance
        bz /= distance
      } else {
        bx = 1
        bz = 0
      }
      x = blocker.x + bx * minDistance
      z = blocker.z + bz * minDistance
      x = clamp(x, -arena.width / 2 + margin, arena.width / 2 - margin)
      z = clamp(z, -arena.depth / 2 + margin, arena.depth / 2 - margin)
    }
    if (rectBlockers.length > 0) {
      const point = { x, z }
      resolveCircleRects(point, this.tuning.tank.halfWidth + 0.35, rectBlockers)
      x = clamp(point.x, -arena.width / 2 + margin, arena.width / 2 - margin)
      z = clamp(point.z, -arena.depth / 2 + margin, arena.depth / 2 - margin)
    }

    const finalPlayerDx = x - player.x
    const finalPlayerDz = z - player.z
    const finalPlayerDistance = Math.hypot(finalPlayerDx, finalPlayerDz)
    if (finalPlayerDistance < playerClearance) {
      if (finalPlayerDistance > 1e-6) {
        x = player.x + finalPlayerDx / finalPlayerDistance * playerClearance
        z = player.z + finalPlayerDz / finalPlayerDistance * playerClearance
      } else {
        x = player.x + ((allyIndex % 2 === 0 ? 1 : -1) * playerClearance)
        z = player.z
      }
      x = clamp(x, -arena.width / 2 + margin, arena.width / 2 - margin)
      z = clamp(z, -arena.depth / 2 + margin, arena.depth / 2 - margin)
    }
    return { x, z }
  }

  private formationSlot(
    tank: TankSnapshot,
    player: TankSnapshot,
    tanks: TankSnapshot[],
    participantId: string,
    arena: { width: number; depth: number },
    blockers: readonly BlockerDef[],
    rectBlockers: readonly RectBlocker[],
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
    if (rectBlockers.length > 0) {
      const point = { x, z }
      resolveCircleRects(point, tuning.tank.halfWidth + 0.35, rectBlockers)
      x = clamp(point.x, -arena.width / 2 + margin, arena.width / 2 - margin)
      z = clamp(point.z, -arena.depth / 2 + margin, arena.depth / 2 - margin)
    }

    const separation = tuning.wingman.separation
    const playerSeparation = tuning.tank.halfWidth + tuning.tank.halfLength + 2.5
    for (const other of tanks) {
      if (other.participantId === participantId || other.participantId === tank.participantId) continue
      const minimum = other.role === 'player' ? Math.max(separation, playerSeparation) : separation
      let dx = x - other.x
      let dz = z - other.z
      const distance = Math.hypot(dx, dz)
      if (distance >= minimum) continue
      if (distance > 1e-9) {
        dx /= distance
        dz /= distance
      } else {
        dx = 1
        dz = 0
      }
      x = other.x + dx * minimum
      z = other.z + dz * minimum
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
    rectBlockers: readonly RectBlocker[],
    sideBias: number,
  ): InputCommand {
    const command = neutralCommand()
    const tuning = this.tuning
    const slot = this.formationSlot(tank, player, tanks, participantId, arena, blockers, rectBlockers)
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

    const slotDir = steerAroundRects(
      { x: tank.x, z: tank.z },
      { x: slot.x, z: slot.z },
      rectBlockers,
      1.2,
      sideBias,
    )
    const detour = this.avoidPlayerDirection(slotDir.x, slotDir.z, tank, player, sideBias)
    const direction = this.avoidBlockers(tank, detour.x, detour.z, blockers)
    const desiredHeading = Math.atan2(direction.x, -direction.z)
    const bearing = wrapAngleRad(desiredHeading - tank.heading)
    if (bearing > turnThreshold) command.right = true
    else if (bearing < -turnThreshold) command.left = true
    if (Math.abs(bearing) <= 0.6) command.forward = true
    return command
  }

  /** Steer around the player before hulls overlap, while preserving outward and tangential movement. */
  private avoidPlayerDirection(
    dirX: number,
    dirZ: number,
    tank: TankSnapshot,
    player: TankSnapshot,
    sideBias: number,
  ): Vec2 {
    if (!player.alive) return { x: dirX, z: dirZ }
    const clearance = this.tuning.tank.halfWidth + this.tuning.tank.halfLength + 2.8
    let awayX = tank.x - player.x
    let awayZ = tank.z - player.z
    const distance = Math.hypot(awayX, awayZ)
    if (distance >= clearance) return { x: dirX, z: dirZ }
    if (distance > 1e-6) {
      awayX /= distance
      awayZ /= distance
    } else {
      awayX = -sideBias
      awayZ = 0
    }
    const toward = dirX * awayX + dirZ * awayZ
    if (toward > 0.2) return { x: dirX, z: dirZ }
    const weight = (clearance - Math.min(distance, clearance)) / clearance
    const tangentX = -awayZ * sideBias
    const tangentZ = awayX * sideBias
    const strength = toward < 0 ? 2.4 : 0.8
    return normalize(
      dirX + awayX * weight * strength + tangentX * weight * 1.1,
      dirZ + awayZ * weight * strength + tangentZ * weight * 1.1,
    )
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

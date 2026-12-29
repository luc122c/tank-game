import type { BlockerDef, InputCommand, TuningConfig } from '../types'
import { clampBoxToArena, resolveBoxRects, resolveTankBlockers } from './collision'
import type { RectBlocker } from './collision'

export type TankMovementBody = { x: number; z: number; heading: number }

export function stepTankMovement(
  body: TankMovementBody,
  command: Pick<InputCommand, 'forward' | 'reverse' | 'left' | 'right'>,
  dt: number,
  tankTuning: TuningConfig['tank'],
  arena: { width: number; depth: number },
  blockers: readonly BlockerDef[],
  rectBlockers: readonly RectBlocker[] = [],
): TankMovementBody {
  let heading = body.heading
  const steer = (command.right ? 1 : 0) - (command.left ? 1 : 0)
  if (steer !== 0) {
    heading += steer * tankTuning.turnRateRad * dt
  }

  const drive = (command.forward ? 1 : 0) - (command.reverse ? 1 : 0)
  let x = body.x
  let z = body.z
  if (drive !== 0) {
    const speed = drive > 0 ? tankTuning.forwardSpeed : tankTuning.reverseSpeed
    const distance = drive * speed * dt
    x += Math.sin(heading) * distance
    z -= Math.cos(heading) * distance
  }

  const shape = { halfWidth: tankTuning.halfWidth, halfLength: tankTuning.halfLength }
  const moved = { x, z, heading }
  clampBoxToArena(moved, shape, arena)
  if (rectBlockers.length > 0) {
    resolveBoxRects(moved, shape, rectBlockers)
    clampBoxToArena(moved, shape, arena)
  }
  if (blockers.length > 0) {
    resolveTankBlockers(moved, blockers, shape)
    clampBoxToArena(moved, shape, arena)
  }

  return moved
}

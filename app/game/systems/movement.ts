import type { BlockerDef, InputCommand, TuningConfig } from '../types'

export type TankMovementBody = { x: number; z: number; heading: number }

function clamp(value: number, min: number, max: number): number {
  if (min > max) return (min + max) / 2
  return Math.max(min, Math.min(max, value))
}

export function stepTankMovement(
  body: TankMovementBody,
  command: Pick<InputCommand, 'forward' | 'reverse' | 'left' | 'right'>,
  dt: number,
  tankTuning: TuningConfig['tank'],
  arena: { width: number; depth: number },
  blockers: readonly BlockerDef[],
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

  const radius = tankTuning.radius
  const limitX = Math.max(0, arena.width / 2 - radius)
  const limitZ = Math.max(0, arena.depth / 2 - radius)
  x = clamp(x, -limitX, limitX)
  z = clamp(z, -limitZ, limitZ)

  if (blockers.length > 0) {
    for (let pass = 0; pass < 2; pass += 1) {
      for (const blocker of blockers) {
        const minDistance = blocker.radius + radius
        let dx = x - blocker.x
        let dz = z - blocker.z
        const distance = Math.hypot(dx, dz)
        if (distance >= minDistance) continue
        if (distance > 1e-9) {
          dx /= distance
          dz /= distance
        } else {
          const prevX = body.x - blocker.x
          const prevZ = body.z - blocker.z
          const prevDistance = Math.hypot(prevX, prevZ)
          if (prevDistance > 1e-9) {
            dx = prevX / prevDistance
            dz = prevZ / prevDistance
          } else {
            dx = 1
            dz = 0
          }
        }
        x = blocker.x + dx * minDistance
        z = blocker.z + dz * minDistance
      }
    }
    x = clamp(x, -limitX, limitX)
    z = clamp(z, -limitZ, limitZ)
  }

  return { x, z, heading }
}

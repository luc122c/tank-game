import type { Vec3 } from '../types'

export type ChaseCameraTargetInput = {
  x: number
  z: number
  heading: number
}

export type ChaseCameraTarget = {
  position: Vec3
  lookAt: Vec3
  fovDeg: number
}

const BASE_ASPECT = 16 / 9
const MAX_ASPECT = 21 / 9
const BASE_DISTANCE = 10
const BASE_HEIGHT = 6
const LOOK_AHEAD = 6
const LOOK_AT_HEIGHT = 1.5

/**
 * Pure chase-camera target for a landscape viewport. Heading 0 faces -Z, so the
 * camera sits behind the tank at +Z relative to heading and looks ahead at -Z.
 * Wider landscape aspects pull the camera slightly back/up; portrait aspects use
 * the 16:9 landscape framing (there is no portrait gameplay camera).
 */
export function chaseCameraTarget(tank: ChaseCameraTargetInput, aspect: number): ChaseCameraTarget {
  const safeAspect = Number.isFinite(aspect) ? aspect : BASE_ASPECT
  const landscapeAspect = Math.min(MAX_ASPECT, Math.max(BASE_ASPECT, safeAspect))
  const widen = landscapeAspect - BASE_ASPECT
  const distance = BASE_DISTANCE + widen * 3
  const height = BASE_HEIGHT + widen * 1.5
  const forwardX = Math.sin(tank.heading)
  const forwardZ = -Math.cos(tank.heading)
  return {
    position: {
      x: tank.x - forwardX * distance,
      y: height,
      z: tank.z - forwardZ * distance,
    },
    lookAt: {
      x: tank.x + forwardX * LOOK_AHEAD,
      y: LOOK_AT_HEIGHT,
      z: tank.z + forwardZ * LOOK_AHEAD,
    },
    fovDeg: 60,
  }
}

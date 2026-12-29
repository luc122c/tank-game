import type { BlockerDef, Vec2 } from '../types'

export type BoxCollisionShape = {
  /** Half extent along the body's right/left axis. */
  readonly halfWidth: number
  /** Half extent along the body's forward/back axis. */
  readonly halfLength: number
}

export type OrientedBody = {
  x: number
  z: number
  heading: number
}

const EPSILON = 1e-9

function clamp(value: number, min: number, max: number): number {
  if (min > max) return (min + max) / 2
  return Math.max(min, Math.min(max, value))
}

function axes(body: OrientedBody): { right: Vec2; forward: Vec2 } {
  const sin = Math.sin(body.heading)
  const cos = Math.cos(body.heading)
  return {
    right: { x: cos, z: sin },
    forward: { x: sin, z: -cos },
  }
}

function projectionRadius(shape: BoxCollisionShape, bodyAxes: { right: Vec2; forward: Vec2 }, axis: Vec2): number {
  return shape.halfWidth * Math.abs(bodyAxes.right.x * axis.x + bodyAxes.right.z * axis.z)
    + shape.halfLength * Math.abs(bodyAxes.forward.x * axis.x + bodyAxes.forward.z * axis.z)
}

export type BoxOverlap = {
  /** Positive means interpenetration depth; zero/negative means touching or separated. */
  overlap: number
  /** Unit normal pointing from B toward A. */
  nx: number
  nz: number
}

/** Separating-axis test for two oriented rectangles (tank / skitter footprints). */
export function boxOverlap(
  a: OrientedBody,
  shapeA: BoxCollisionShape,
  b: OrientedBody,
  shapeB: BoxCollisionShape,
): BoxOverlap {
  const axesA = axes(a)
  const axesB = axes(b)
  const candidates: Vec2[] = [axesA.right, axesA.forward, axesB.right, axesB.forward]
  const dx = a.x - b.x
  const dz = a.z - b.z
  let minimum = Number.POSITIVE_INFINITY
  let normalX = 1
  let normalZ = 0
  for (const axis of candidates) {
    const radiusA = projectionRadius(shapeA, axesA, axis)
    const radiusB = projectionRadius(shapeB, axesB, axis)
    const centerDistance = dx * axis.x + dz * axis.z
    const overlap = radiusA + radiusB - Math.abs(centerDistance)
    if (overlap < minimum) {
      minimum = overlap
      const sign = centerDistance >= 0 ? 1 : -1
      normalX = axis.x * sign
      normalZ = axis.z * sign
    }
  }
  return { overlap: minimum, nx: normalX, nz: normalZ }
}

export function closestPointOnBox(
  body: OrientedBody,
  shape: BoxCollisionShape,
  pointX: number,
  pointZ: number,
): { x: number; z: number; distance: number } {
  const bodyAxes = axes(body)
  const dx = pointX - body.x
  const dz = pointZ - body.z
  const localRight = dx * bodyAxes.right.x + dz * bodyAxes.right.z
  const localForward = dx * bodyAxes.forward.x + dz * bodyAxes.forward.z
  const clampedRight = clamp(localRight, -shape.halfWidth, shape.halfWidth)
  const clampedForward = clamp(localForward, -shape.halfLength, shape.halfLength)
  const x = body.x + bodyAxes.right.x * clampedRight + bodyAxes.forward.x * clampedForward
  const z = body.z + bodyAxes.right.z * clampedRight + bodyAxes.forward.z * clampedForward
  return { x, z, distance: Math.hypot(pointX - x, pointZ - z) }
}

export function clampBoxToArena(
  body: OrientedBody,
  shape: BoxCollisionShape,
  arena: { width: number; depth: number },
): void {
  const sin = Math.abs(Math.sin(body.heading))
  const cos = Math.abs(Math.cos(body.heading))
  const extentX = shape.halfWidth * cos + shape.halfLength * sin
  const extentZ = shape.halfWidth * sin + shape.halfLength * cos
  const limitX = Math.max(0, arena.width / 2 - extentX)
  const limitZ = Math.max(0, arena.depth / 2 - extentZ)
  body.x = clamp(body.x, -limitX, limitX)
  body.z = clamp(body.z, -limitZ, limitZ)
}

export function resolveTankBlockers(
  tank: OrientedBody,
  blockers: readonly BlockerDef[],
  shape: BoxCollisionShape,
): void {
  for (let pass = 0; pass < 2; pass += 1) {
    for (const blocker of blockers) {
      const closest = closestPointOnBox(tank, shape, blocker.x, blocker.z)
      let dx = closest.x - blocker.x
      let dz = closest.z - blocker.z
      const distance = Math.hypot(dx, dz)
      if (distance >= blocker.radius) continue
      if (distance > EPSILON) {
        dx /= distance
        dz /= distance
      } else {
        const fallbackX = tank.x - blocker.x
        const fallbackZ = tank.z - blocker.z
        const fallbackDistance = Math.hypot(fallbackX, fallbackZ)
        if (fallbackDistance > EPSILON) {
          dx = fallbackX / fallbackDistance
          dz = fallbackZ / fallbackDistance
        } else {
          dx = 1
          dz = 0
        }
      }
      const push = blocker.radius - distance
      tank.x += dx * push
      tank.z += dz * push
    }
  }
}

export function resolveTankTankOverlaps(
  tanks: OrientedBody[],
  shape: BoxCollisionShape,
  arena: { width: number; depth: number },
  blockers: readonly BlockerDef[] = [],
): void {
  for (let pass = 0; pass < 3; pass += 1) {
    for (let i = 0; i < tanks.length; i += 1) {
      const first = tanks[i]!
      for (let j = i + 1; j < tanks.length; j += 1) {
        const second = tanks[j]!
        const overlap = boxOverlap(first, shape, second, shape)
        if (overlap.overlap <= 1e-7) continue
        const push = overlap.overlap / 2
        first.x += overlap.nx * push
        first.z += overlap.nz * push
        second.x -= overlap.nx * push
        second.z -= overlap.nz * push
      }
    }
    for (const tank of tanks) {
      if (blockers.length > 0) resolveTankBlockers(tank, blockers, shape)
      clampBoxToArena(tank, shape, arena)
    }
  }
}

/** Push a skitter rectangle out of a tank rectangle; the tank keeps its position. */
export function separateBoxFromBox(
  mover: OrientedBody,
  moverShape: BoxCollisionShape,
  anchor: OrientedBody,
  anchorShape: BoxCollisionShape,
): boolean {
  const overlap = boxOverlap(mover, moverShape, anchor, anchorShape)
  if (overlap.overlap <= 1e-7) return false
  mover.x += overlap.nx * overlap.overlap
  mover.z += overlap.nz * overlap.overlap
  return true
}

/** Separate two skitter rectangles equally. */
export function separateBoxesEqually(
  first: OrientedBody,
  second: OrientedBody,
  shape: BoxCollisionShape,
): boolean {
  const overlap = boxOverlap(first, shape, second, shape)
  if (overlap.overlap <= 1e-7) return false
  const push = overlap.overlap / 2
  first.x += overlap.nx * push
  first.z += overlap.nz * push
  second.x -= overlap.nx * push
  second.z -= overlap.nz * push
  return true
}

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

export type RectBlocker = {
  x: number
  z: number
  halfWidth: number
  halfDepth: number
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

export function resolveBoxRects(
  body: OrientedBody,
  shape: BoxCollisionShape,
  rects: readonly RectBlocker[],
): void {
  if (rects.length === 0) return
  for (let pass = 0; pass < 2; pass += 1) {
    for (const rect of rects) {
      const overlap = boxOverlap(
        body,
        shape,
        { x: rect.x, z: rect.z, heading: 0 },
        { halfWidth: rect.halfWidth, halfLength: rect.halfDepth },
      )
      if (overlap.overlap <= 1e-7) continue
      body.x += overlap.nx * overlap.overlap
      body.z += overlap.nz * overlap.overlap
    }
  }
}

export function resolveCircleRects(point: { x: number; z: number }, radius: number, rects: readonly RectBlocker[]): void {
  if (rects.length === 0) return
  for (let pass = 0; pass < 2; pass += 1) {
    for (const rect of rects) {
      const halfWidth = rect.halfWidth + radius
      const halfDepth = rect.halfDepth + radius
      const dx = point.x - rect.x
      const dz = point.z - rect.z
      const overlapX = halfWidth - Math.abs(dx)
      const overlapZ = halfDepth - Math.abs(dz)
      if (overlapX <= 1e-7 || overlapZ <= 1e-7) continue
      if (overlapX <= overlapZ) point.x += (dx >= 0 ? 1 : -1) * overlapX
      else point.z += (dz >= 0 ? 1 : -1) * overlapZ
    }
  }
}

function segmentRectEntry(
  from: Vec2,
  to: Vec2,
  rect: RectBlocker,
  padding: number,
): number | null {
  const halfWidth = rect.halfWidth + padding
  const halfDepth = rect.halfDepth + padding
  const minX = rect.x - halfWidth
  const maxX = rect.x + halfWidth
  const minZ = rect.z - halfDepth
  const maxZ = rect.z + halfDepth
  const dx = to.x - from.x
  const dz = to.z - from.z
  let tMin = 0
  let tMax = 1
  const axes: [number, number, number, number][] = [
    [dx, from.x, minX, maxX],
    [dz, from.z, minZ, maxZ],
  ]
  for (const [delta, origin, min, max] of axes) {
    if (Math.abs(delta) <= EPSILON) {
      if (origin < min || origin > max) return null
      continue
    }
    const t1 = (min - origin) / delta
    const t2 = (max - origin) / delta
    const near = Math.min(t1, t2)
    const far = Math.max(t1, t2)
    tMin = Math.max(tMin, near)
    tMax = Math.min(tMax, far)
    if (tMin > tMax) return null
  }
  return tMin <= 1 && tMax >= 0 ? tMin : null
}

function pointInRects(x: number, z: number, rects: readonly RectBlocker[], padding: number): boolean {
  for (const rect of rects) {
    if (Math.abs(x - rect.x) < rect.halfWidth + padding && Math.abs(z - rect.z) < rect.halfDepth + padding) {
      return true
    }
  }
  return false
}

/** Unit direction toward a goal, sliding along building faces when the direct line is blocked. */
export function steerAroundRects(
  from: Vec2,
  to: Vec2,
  rects: readonly RectBlocker[],
  padding: number,
  sideBias: number,
): Vec2 {
  const dx = to.x - from.x
  const dz = to.z - from.z
  const length = Math.hypot(dx, dz)
  if (length <= EPSILON) return { x: 0, z: -1 }
  const baseX = dx / length
  const baseZ = dz / length
  if (rects.length === 0) return { x: baseX, z: baseZ }
  const fromInside = pointInRects(from.x, from.z, rects, padding)
  if (!fromInside) {
    let blocking: RectBlocker | null = null
    let bestEntry = Number.POSITIVE_INFINITY
    for (const rect of rects) {
      const entry = segmentRectEntry(from, to, rect, padding)
      if (entry !== null && entry < bestEntry) {
        blocking = rect
        bestEntry = entry
      }
    }
    if (!blocking) return { x: baseX, z: baseZ }
    return steerAlongRect(from, to, blocking, padding, sideBias)
  }
  return { x: baseX, z: baseZ }
}

function steerAlongRect(
  from: Vec2,
  to: Vec2,
  blocking: RectBlocker,
  padding: number,
  sideBias: number,
): Vec2 {
  const minX = blocking.x - blocking.halfWidth - padding
  const maxX = blocking.x + blocking.halfWidth + padding
  const minZ = blocking.z - blocking.halfDepth - padding
  const maxZ = blocking.z + blocking.halfDepth + padding
  const left = from.x <= minX
  const right = from.x >= maxX
  const lowZ = from.z <= minZ
  const highZ = from.z >= maxZ
  const clockwise = sideBias >= 0
  let tx = 0
  let tz = 0

  if (clockwise) {
    if (right && lowZ) tz = 1
    else if (right && highZ) tx = -1
    else if (left && highZ) tz = -1
    else if (left && lowZ) tx = 1
    else if (lowZ) tx = 1
    else if (right) tz = 1
    else if (highZ) tx = -1
    else if (left) tz = -1
  } else {
    if (left && lowZ) tz = 1
    else if (left && highZ) tx = 1
    else if (right && highZ) tz = -1
    else if (right && lowZ) tx = -1
    else if (lowZ) tx = -1
    else if (left) tz = 1
    else if (highZ) tx = 1
    else if (right) tz = -1
  }
  if (tx === 0 && tz === 0) {
    const outX = from.x - blocking.x
    const outZ = from.z - blocking.z
    if (Math.abs(outX) / (blocking.halfWidth + padding) > Math.abs(outZ) / (blocking.halfDepth + padding)) {
      tx = outX >= 0 ? 1 : -1
    } else {
      tz = outZ >= 0 ? 1 : -1
    }
  }
  const outwardX = left ? -1 : right ? 1 : 0
  const outwardZ = lowZ ? -1 : highZ ? 1 : 0
  let dirX = tx + outwardX * 0.35
  let dirZ = tz + outwardZ * 0.35
  const length = Math.hypot(dirX, dirZ)
  if (length > EPSILON) {
    dirX /= length
    dirZ /= length
  }
  return { x: dirX, z: dirZ }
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

/**
 * Separate overlapping tank hulls. When `protectedIndex` is given, that tank keeps
 * its position and the overlapping tank is pushed out completely (AI yields to the player).
 */
export function resolveTankTankOverlaps(
  tanks: OrientedBody[],
  shape: BoxCollisionShape,
  arena: { width: number; depth: number },
  blockers: readonly BlockerDef[] = [],
  rectBlockers: readonly RectBlocker[] = [],
  protectedIndex?: number,
): void {
  for (let pass = 0; pass < 3; pass += 1) {
    for (let i = 0; i < tanks.length; i += 1) {
      const first = tanks[i]!
      for (let j = i + 1; j < tanks.length; j += 1) {
        const second = tanks[j]!
        const overlap = boxOverlap(first, shape, second, shape)
        if (overlap.overlap <= 1e-7) continue
        if (protectedIndex === i) {
          second.x -= overlap.nx * overlap.overlap
          second.z -= overlap.nz * overlap.overlap
        } else if (protectedIndex === j) {
          first.x += overlap.nx * overlap.overlap
          first.z += overlap.nz * overlap.overlap
        } else {
          const push = overlap.overlap / 2
          first.x += overlap.nx * push
          first.z += overlap.nz * push
          second.x -= overlap.nx * push
          second.z -= overlap.nz * push
        }
      }
    }
    for (const tank of tanks) {
      if (rectBlockers.length > 0) resolveBoxRects(tank, shape, rectBlockers)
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

import type { EnemySnapshot, EntityId, TankSnapshot, TuningConfig } from './types'

export function wrapAngleRad(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle))
}

export function bearingToPoint(
  tank: Pick<TankSnapshot, 'x' | 'z' | 'heading'>,
  x: number,
  z: number,
): number {
  const dx = x - tank.x
  const dz = z - tank.z
  return wrapAngleRad(Math.atan2(dx, -dz) - tank.heading)
}

export function isEnemyEligibleForTank(
  tank: Pick<TankSnapshot, 'x' | 'z' | 'heading'>,
  enemy: Pick<EnemySnapshot, 'x' | 'z' | 'aimRadius' | 'alive'>,
  tuning: TuningConfig,
): { eligible: boolean; absBearing: number; distance: number } {
  if (!enemy.alive) return { eligible: false, absBearing: Number.POSITIVE_INFINITY, distance: Number.POSITIVE_INFINITY }
  const dx = enemy.x - tank.x
  const dz = enemy.z - tank.z
  const distance = Math.hypot(dx, dz)
  if (distance <= 0 || distance > tuning.lock.range) {
    return { eligible: false, absBearing: Number.POSITIVE_INFINITY, distance }
  }
  const forwardX = Math.sin(tank.heading)
  const forwardZ = -Math.cos(tank.heading)
  if (dx * forwardX + dz * forwardZ <= 0) {
    return { eligible: false, absBearing: Number.POSITIVE_INFINITY, distance }
  }
  const absBearing = Math.abs(bearingToPoint(tank, enemy.x, enemy.z))
  const aimRadius = Math.max(0, Math.min(1, enemy.aimRadius / distance))
  const allowance = tuning.lock.halfAngleRad + Math.asin(aimRadius)
  return { eligible: absBearing <= allowance, absBearing, distance }
}

export function selectLockTarget(args: {
  tank: TankSnapshot
  enemies: EnemySnapshot[]
  currentId: EntityId | null
  tuning: TuningConfig
}): EntityId | null {
  const { tank, enemies, currentId, tuning } = args
  if (!tank.alive) return null

  const candidates: { id: EntityId; absBearing: number; distance: number }[] = []
  for (const enemy of enemies) {
    const result = isEnemyEligibleForTank(tank, enemy, tuning)
    if (result.eligible) {
      candidates.push({ id: enemy.id, absBearing: result.absBearing, distance: result.distance })
    }
  }
  if (candidates.length === 0) return null

  if (currentId !== null && candidates.some((candidate) => candidate.id === currentId)) {
    return currentId
  }

  candidates.sort((a, b) => {
    if (a.absBearing !== b.absBearing) return a.absBearing - b.absBearing
    if (a.distance !== b.distance) return a.distance - b.distance
    if (a.id === b.id) return 0
    return a.id < b.id ? -1 : 1
  })
  return candidates[0]!.id
}

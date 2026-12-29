import type { DestructibleSnapshot, HeroBuildingDef, LevelDefinition, PropDef } from '../types'

export type DestructibleDef =
  | { kind: 'prop'; def: PropDef }
  | { kind: 'hero-building'; def: HeroBuildingDef }

export function createDestructibleSnapshots(level: LevelDefinition): DestructibleSnapshot[] {
  const props = level.props.map((prop, index): DestructibleSnapshot => ({
    id: prop.id,
    kind: 'prop',
    defIndex: index,
    x: prop.x,
    z: prop.z,
    hp: prop.hp,
    maxHp: prop.hp,
    destroyed: false,
  }))
  const buildings = level.heroBuildings.map((building, index): DestructibleSnapshot => ({
    id: building.id,
    kind: 'hero-building',
    defIndex: index,
    x: building.x,
    z: building.z,
    hp: building.hp,
    maxHp: building.hp,
    destroyed: false,
  }))
  return [...props, ...buildings]
}

export function getDestructibleDef(level: LevelDefinition, snapshot: DestructibleSnapshot): DestructibleDef | null {
  if (snapshot.kind === 'prop') {
    const def = level.props[snapshot.defIndex]
    return def ? { kind: 'prop', def } : null
  }
  const def = level.heroBuildings[snapshot.defIndex]
  return def ? { kind: 'hero-building', def } : null
}

export function isPointInDestructible(
  snapshot: DestructibleSnapshot,
  def: DestructibleDef,
  x: number,
  z: number,
  padding = 0,
): boolean {
  if (def.kind === 'prop') {
    return Math.hypot(x - snapshot.x, z - snapshot.z) <= def.def.radius + padding
  }
  return Math.abs(x - snapshot.x) <= def.def.width / 2 + padding
    && Math.abs(z - snapshot.z) <= def.def.depth / 2 + padding
}

export function distanceToDestructible(
  snapshot: DestructibleSnapshot,
  def: DestructibleDef,
  x: number,
  z: number,
): number {
  if (def.kind === 'prop') {
    return Math.max(0, Math.hypot(x - snapshot.x, z - snapshot.z) - def.def.radius)
  }
  const dx = Math.max(0, Math.abs(x - snapshot.x) - def.def.width / 2)
  const dz = Math.max(0, Math.abs(z - snapshot.z) - def.def.depth / 2)
  return Math.hypot(dx, dz)
}

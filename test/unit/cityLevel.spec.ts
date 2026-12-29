import { expect, it } from 'vitest'
import { CITY_LEVEL } from '~/game/levels/city'
import { PVE_MODE, createSquadParticipants } from '~/game/modes/pve'
import { makeTestLevel, makeTestParticipants } from './helpers/testLevel'

it('defines the three-phase city run', () => {
  expect(CITY_LEVEL.id).toBe('city')
  expect(CITY_LEVEL.phases.map(p => p.id)).toEqual(['swarm', 'mini-boss', 'boss'])
  expect(CITY_LEVEL.phases[0]).toMatchObject({ kind: 'swarm', timerSec: 90, objectives: [{ type: 'destroy-quota', count: 100 }], spawn: { type: 'swarm', quotaByKind: { skitter: 72, perch: 28 } } })
  expect(CITY_LEVEL.phases[0].onClear).toEqual([])
  expect(CITY_LEVEL.phases[1]).toMatchObject({ kind: 'boss', timerSec: 60, objectives: [{ type: 'defeat-boss', bossKind: 'mini-boss', hp: 3000 }], onClear: [{ type: 'collapse-hero-building', buildingIndex: 0 }] })
  expect(CITY_LEVEL.phases[2]).toMatchObject({ kind: 'boss', timerSec: 90, objectives: [{ type: 'defeat-boss', bossKind: 'boss', hp: 9000, escalateAtHpFraction: 0.5, onEscalate: [{ type: 'collapse-hero-building', buildingIndex: 1 }] }], onClear: [] })
  expect(CITY_LEVEL.phases[0].spawn.type === 'swarm' && CITY_LEVEL.phases[0].spawn.quotaByKind.skitter + CITY_LEVEL.phases[0].spawn.quotaByKind.perch).toBe(100)
  expect(CITY_LEVEL.collision.blockers).toEqual([])
  expect(CITY_LEVEL.assets.textures).toEqual(['asphalt', 'concrete', 'facade'])
  expect(CITY_LEVEL.heroBuildings.filter(b => b.collapse === 'on-damage')).toHaveLength(1)
  expect(CITY_LEVEL.allyStarts).toHaveLength(3)
  expect(createSquadParticipants().map(p => [p.id, p.control, p.displayName])).toEqual([['p0', 'local-human', undefined], ['p1', 'ai', 'Alpha'], ['p2', 'ai', 'Bravo'], ['p3', 'ai', 'Charlie']])
  expect(PVE_MODE).toMatchObject({ id: 'pve', kind: 'pve', participants: { min: 1, max: 4, aiFill: true, teams: false, allowedControls: ['local-human', 'ai'] }, friendlyFire: false, winCondition: 'complete-level', scoring: 'pve', phases: 'level-default' })
})

it('uses an expanded city arena and keeps every spawn, prop and hero building inside it', () => {
  expect(CITY_LEVEL.arena).toEqual({ width: 84, depth: 70 })
  const halfW = CITY_LEVEL.arena.width / 2
  const halfD = CITY_LEVEL.arena.depth / 2
  expect(Math.abs(CITY_LEVEL.tankStart.x)).toBeLessThanOrEqual(halfW - 1.3)
  expect(Math.abs(CITY_LEVEL.tankStart.z)).toBeLessThanOrEqual(halfD - 1.3)
  for (const start of CITY_LEVEL.allyStarts) {
    expect(Math.abs(start.x)).toBeLessThanOrEqual(halfW - 1.3)
    expect(Math.abs(start.z)).toBeLessThanOrEqual(halfD - 1.3)
  }
  for (const building of CITY_LEVEL.heroBuildings) {
    expect(Math.abs(building.x) + building.width / 2).toBeLessThanOrEqual(halfW)
    expect(Math.abs(building.z) + building.depth / 2).toBeLessThanOrEqual(halfD)
  }
  for (const prop of CITY_LEVEL.props) {
    expect(Math.abs(prop.x) + prop.radius).toBeLessThanOrEqual(halfW)
    expect(Math.abs(prop.z) + prop.radius).toBeLessThanOrEqual(halfD)
  }
  for (const phase of CITY_LEVEL.phases) {
    if (phase.spawn.type !== 'boss') continue
    expect(Math.abs(phase.spawn.start.x)).toBeLessThanOrEqual(halfW)
    expect(Math.abs(phase.spawn.start.z)).toBeLessThanOrEqual(halfD)
  }
})

it('places the three city ally starts in bounds near the player start', () => {
  expect(CITY_LEVEL.allyStarts).toHaveLength(3)
  expect(new Set(CITY_LEVEL.allyStarts.map((start) => `${start.x},${start.z}`)).size).toBe(3)
  const maxX = CITY_LEVEL.arena.width / 2 - 1.3
  const maxZ = CITY_LEVEL.arena.depth / 2 - 1.3
  for (const start of CITY_LEVEL.allyStarts) {
    expect(Math.abs(start.x)).toBeLessThanOrEqual(maxX)
    expect(Math.abs(start.z)).toBeLessThanOrEqual(maxZ)
    expect(Math.hypot(start.x - CITY_LEVEL.tankStart.x, start.z - CITY_LEVEL.tankStart.z)).toBeLessThanOrEqual(6)
  }
})

it('provides small test fixtures and selectable ally counts', () => {
  const level = makeTestLevel()
  expect(level.id).toBe('test')
  expect(level.tankStart).toBeDefined()
  expect(level.allyStarts).toHaveLength(3)
  expect(makeTestParticipants()).toHaveLength(1)
  expect(makeTestParticipants(3).map(p => p.displayName)).toEqual([undefined, 'Alpha', 'Bravo', 'Charlie'])
  const custom = makeTestLevel({ phases: [CITY_LEVEL.phases[0]] })
  expect(custom.phases).toHaveLength(1)
  expect(level.phases).toHaveLength(3)
})

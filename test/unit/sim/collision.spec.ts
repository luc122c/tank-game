import { expect, it } from 'vitest'
import { DEFAULT_TUNING } from '~/game/config'
import { PVE_MODE } from '~/game/modes/pve'
import { GameSim } from '~/game/state'
import { SwarmDirector } from '~/game/systems/swarm'
import type { SwarmEnemy } from '~/game/systems/swarm'
import type { InputCommand, LevelDefinition, PhaseDefinition } from '~/game/types'
import { makeTestLevel, makeTestParticipants } from '../helpers/testLevel'

const NONE: InputCommand = { forward: false, reverse: false, left: false, right: false, fire: false, pause: false }

type Box = { x: number; z: number; heading: number; halfWidth: number; halfLength: number }

// Rendered hull/track bounds are 3.03 wide x 4.42 long; skitter visual bounds are 2.01 x 1.85.
const TANK_HALF_WIDTH = 1.5
const TANK_HALF_LENGTH = 2.2
const SKITTER_HALF_WIDTH = 1
const SKITTER_HALF_LENGTH = 0.93

function boxOverlap(a: Box, b: Box): number {
  const axes = [a, b].flatMap((body) => {
    const sin = Math.sin(body.heading)
    const cos = Math.cos(body.heading)
    return [
      { x: cos, z: sin },
      { x: sin, z: -cos },
    ]
  })
  let minimum = Number.POSITIVE_INFINITY
  for (const axis of axes) {
    const radius = (body: Box) => {
      const sin = Math.sin(body.heading)
      const cos = Math.cos(body.heading)
      const right = Math.abs(cos * axis.x + sin * axis.z)
      const forward = Math.abs(sin * axis.x - cos * axis.z)
      return body.halfWidth * right + body.halfLength * forward
    }
    const centerDistance = Math.abs((a.x - b.x) * axis.x + (a.z - b.z) * axis.z)
    minimum = Math.min(minimum, radius(a) + radius(b) - centerDistance)
  }
  return minimum
}

function tankBox(tank: { x: number; z: number; heading: number }): Box {
  return { ...tank, halfWidth: TANK_HALF_WIDTH, halfLength: TANK_HALF_LENGTH }
}

function skitterBox(enemy: { x: number; z: number; heading: number }): Box {
  return { ...enemy, halfWidth: SKITTER_HALF_WIDTH, halfLength: SKITTER_HALF_LENGTH }
}

function quietPhase(overrides: Partial<PhaseDefinition> = {}): PhaseDefinition {
  return {
    id: 'swarm',
    kind: 'swarm',
    title: 'Quiet',
    intro: { text: 'Quiet', durationTicks: 1 },
    timerSec: 30,
    objectives: [{ type: 'destroy-quota', enemyKinds: ['skitter'], count: 1 }],
    spawn: {
      type: 'swarm',
      quotaByKind: { skitter: 0, perch: 0 },
      volatileChance: 0,
      activeCap: { high: 4, low: 4 },
      spawnIntervalTicks: 1,
    },
    onClear: [],
    onFail: 'end-run',
    ...overrides,
  }
}

function startPlaying(sim: GameSim): void {
  let guard = 0
  while (sim.getSnapshot().phase?.stage !== 'playing' && guard < 100) {
    sim.step()
    guard += 1
  }
}

function makeSkitter(id: string, x: number, z: number): SwarmEnemy {
  return {
    id,
    kind: 'skitter',
    x,
    z,
    heading: 0,
    aimRadius: DEFAULT_TUNING.swarm.skitter.aimRadius,
    aimHeight: DEFAULT_TUNING.swarm.skitter.aimHeight,
    hp: DEFAULT_TUNING.swarm.skitter.hp,
    maxHp: DEFAULT_TUNING.swarm.skitter.hp,
    alive: true,
    volatile: false,
    contactCooldownTicks: 0,
    attackCooldownTicks: 0,
  }
}

function runSwarmDirector(
  director: SwarmDirector,
  enemies: SwarmEnemy[],
  tanks: { participantId: string; role: 'player' | 'ally'; x: number; z: number; heading: number; alive: boolean }[],
  ticks: number,
  rectBlockers: { x: number; z: number; halfWidth: number; halfDepth: number }[] = [],
): number {
  let attacks = 0
  for (let tick = 0; tick < ticks; tick += 1) {
    director.updateEnemies({
      enemies,
      tanks,
      dt: 1 / 60,
      tuning: DEFAULT_TUNING,
      arena: { width: 60, depth: 50 },
      callbacks: {
        damageTank: () => {},
        fireEnemyProjectile: () => {},
        enemyAttack: () => { attacks += 1 },
      },
      rectBlockers,
    })
  }
  return attacks
}

it('uses bounding-rectangle collision dimensions that match the rendered models', () => {
  expect(DEFAULT_TUNING.tank.halfWidth).toBe(TANK_HALF_WIDTH)
  expect(DEFAULT_TUNING.tank.halfLength).toBe(TANK_HALF_LENGTH)
  expect(DEFAULT_TUNING.swarm.skitter.halfWidth).toBe(SKITTER_HALF_WIDTH)
  expect(DEFAULT_TUNING.swarm.skitter.halfLength).toBe(SKITTER_HALF_LENGTH)
})

it('separates overlapping friendly tanks and prevents phasing', () => {
  const level: LevelDefinition = makeTestLevel({
    tankStart: { x: 0, z: 0 },
    allyStarts: [{ x: 0, z: -1 }],
    phases: [quietPhase()],
  })
  const sim = new GameSim({
    level,
    mode: PVE_MODE,
    participants: makeTestParticipants(1),
  })
  startPlaying(sim)
  for (let tick = 0; tick < 30; tick += 1) {
    sim.step({ p0: NONE })
    const [player, ally] = sim.getSnapshot().tanks
    expect(boxOverlap(tankBox(player!), tankBox(ally!)), `tick ${tick}`).toBeLessThanOrEqual(0.05)
  }
})

it('stops skitters at the tank hull and pushes them out when overlapping', () => {
  const spawn = {
    type: 'swarm' as const,
    quotaByKind: { skitter: 1, perch: 0 },
    volatileChance: 0,
    activeCap: { high: 1, low: 1 },
    spawnIntervalTicks: 1,
  }
  const director = new SwarmDirector(spawn, 'high')
  const tank = { participantId: 'p0', role: 'player' as const, x: 0, z: 0, heading: 0, alive: true }
  const enemy = makeSkitter('e-1', 0, -10)
  const attacks = runSwarmDirector(director, [enemy], [tank], 180)
  expect(boxOverlap(skitterBox(enemy), tankBox(tank))).toBeLessThanOrEqual(0.05)
  expect(attacks).toBeGreaterThanOrEqual(1)

  const overlapping = makeSkitter('e-2', 0, -1.2)
  runSwarmDirector(director, [overlapping], [tank], 1)
  expect(boxOverlap(skitterBox(overlapping), tankBox(tank))).toBeLessThanOrEqual(0.05)
})

it('stops friendly tanks at active buildings and lets them pass once the building collapses', () => {
  const level = makeTestLevel({
    allyStarts: [],
    tankStart: { x: 0, z: 10 },
    props: [],
    heroBuildings: [
      { id: 'gate', x: 0, z: 0, width: 8, depth: 6, height: 20, hp: 1, collapse: 'on-damage', fracturePieces: 4 },
    ],
    phases: [quietPhase()],
  })
  const sim = new GameSim({ level, mode: PVE_MODE, participants: makeTestParticipants(0) })
  startPlaying(sim)
  for (let tick = 0; tick < 90; tick += 1) sim.step({ p0: { ...NONE, forward: true } })
  const stopped = sim.getSnapshot().tanks[0]!
  expect(stopped.z).toBeGreaterThanOrEqual(3 + TANK_HALF_LENGTH - 0.05)

  const events: { type: string }[] = []
  for (let tick = 0; tick < 30; tick += 1) events.push(...sim.step({ p0: { ...NONE, fire: true } }))
  expect(events.some((event) => event.type === 'building-collapsed')).toBe(true)
  expect(sim.getSnapshot().destructibles.find((entry) => entry.id === 'gate')?.destroyed).toBe(true)

  for (let tick = 0; tick < 120; tick += 1) sim.step({ p0: { ...NONE, forward: true } })
  expect(sim.getSnapshot().tanks[0]!.z).toBeLessThan(0)
})

it('keeps skitters out of buildings while letting them steer around to reach the tank', () => {
  const spawn = {
    type: 'swarm' as const,
    quotaByKind: { skitter: 1, perch: 0 },
    volatileChance: 0,
    activeCap: { high: 1, low: 1 },
    spawnIntervalTicks: 1,
  }
  const director = new SwarmDirector(spawn, 'high')
  const tank = { participantId: 'p0', role: 'player' as const, x: 0, z: 10, heading: 0, alive: true }
  const enemy = makeSkitter('e-1', 0, -8)
  const rects = [{ x: 0, z: 0, halfWidth: 3, halfDepth: 2 }]
  const buildingBox: Box = { x: 0, z: 0, heading: 0, halfWidth: 3, halfLength: 2 }
  let attacks = 0
  let closest = Number.POSITIVE_INFINITY
  for (let tick = 0; tick < 700; tick += 1) {
    attacks += runSwarmDirector(director, [enemy], [tank], 1, rects)
    expect(boxOverlap(skitterBox(enemy), buildingBox), `building overlap tick ${tick}`).toBeLessThanOrEqual(0.05)
    closest = Math.min(closest, Math.hypot(enemy.x - tank.x, enemy.z - tank.z))
  }
  expect(closest).toBeLessThan(4)
  expect(attacks).toBeGreaterThanOrEqual(1)
})

it('keeps converging skitters from stacking inside each other or the tank', () => {
  const spawn = {
    type: 'swarm' as const,
    quotaByKind: { skitter: 1, perch: 0 },
    volatileChance: 0,
    activeCap: { high: 2, low: 2 },
    spawnIntervalTicks: 1,
  }
  const director = new SwarmDirector(spawn, 'high')
  const tank = { participantId: 'p0', role: 'player' as const, x: 0, z: 0, heading: 0, alive: true }
  const enemies = [makeSkitter('e-1', -0.4, -10), makeSkitter('e-2', 0.4, -10)]
  let attacks = 0
  for (let tick = 0; tick < 240; tick += 1) {
    attacks += runSwarmDirector(director, enemies, [tank], 1)
    for (const enemy of enemies) {
      expect(boxOverlap(skitterBox(enemy), tankBox(tank)), `tank gap tick ${tick}`).toBeLessThanOrEqual(0.05)
    }
    expect(boxOverlap(skitterBox(enemies[0]!), skitterBox(enemies[1]!)), `skitter gap tick ${tick}`).toBeLessThanOrEqual(0.05)
  }
  expect(attacks).toBeGreaterThanOrEqual(1)
})

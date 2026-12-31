import { expect, it } from 'vitest'
import { GameSim } from '~/game/state'
import type { GameSimOptions } from '~/game/state'
import { DEFAULT_TUNING, SIM_DT } from '~/game/config'
import { PVE_MODE } from '~/game/modes/pve'
import { boxOverlap, closestPointOnBox } from '~/game/systems/collision'
import { stepTankMovement } from '~/game/systems/movement'
import type { InputCommand, LevelDefinition, PhaseDefinition, SimEvent, SimSnapshot } from '~/game/types'
import { makeTestLevel, makeTestParticipants } from '../helpers/testLevel'

const NONE: InputCommand = { forward: false, reverse: false, left: false, right: false, fire: false, pause: false }
const RIGHT: InputCommand = { ...NONE, right: true }
const FORWARD: InputCommand = { ...NONE, forward: true }
const FIRE: InputCommand = { ...NONE, fire: true }

class SquadSim extends GameSim {
  hurt(participantId: string, amount: number) {
    const events: SimEvent[] = []
    this.damageTank(participantId, amount, events)
    return events
  }

  drop(kind: 'rotary' | 'siege-rocket', x: number, z: number) {
    const events: SimEvent[] = []
    this.spawnPickup(kind, x, z, events)
    return events
  }
}

const tinyLevel = {
  arena: { width: 12, depth: 12 },
  tankStart: { x: 0, z: 2 },
  allyStarts: [{ x: -2, z: 4 }, { x: 2, z: 4 }, { x: 0, z: 5 }],
}

function makeSquadPhase(overrides: Partial<PhaseDefinition> = {}): PhaseDefinition {
  return {
    id: 'swarm',
    kind: 'swarm',
    title: 'Squad Swarm',
    intro: { text: 'Swarm', durationTicks: 1 },
    timerSec: 30,
    objectives: [{ type: 'destroy-quota', enemyKinds: ['skitter'], count: 3 }],
    spawn: {
      type: 'swarm',
      quotaByKind: { skitter: 3, perch: 0 },
      volatileChance: 0,
      activeCap: { high: 4, low: 4 },
      spawnIntervalTicks: 2,
    },
    onClear: [],
    onFail: 'end-run',
    ...overrides,
  }
}

function makeSquadSim(opts: {
  phase?: Partial<PhaseDefinition>
  level?: Partial<LevelDefinition>
  tuning?: GameSimOptions['tuning']
  allyCount?: 1 | 2 | 3
} = {}): SquadSim {
  const basePhases = makeTestLevel().phases
  const level = makeTestLevel({ ...tinyLevel, ...opts.level })
  level.phases = [makeSquadPhase(opts.phase), basePhases[1]!, basePhases[2]!]
  return new SquadSim({
    level,
    mode: PVE_MODE,
    participants: makeTestParticipants(opts.allyCount ?? 3),
    tuning: opts.tuning,
  })
}

function startPlaying(sim: GameSim): SimEvent[] {
  const events: SimEvent[] = []
  let guard = 0
  while (sim.getSnapshot().phase?.stage !== 'playing' && guard < 100) {
    events.push(...sim.step())
    guard += 1
  }
  return events
}

function runUntil(
  sim: GameSim,
  stop: (events: SimEvent[], snapshot: SimSnapshot) => boolean,
  maxTicks = 1500,
  commands: Readonly<Record<string, InputCommand>> = {},
): SimEvent[] {
  const events: SimEvent[] = []
  for (let tick = 0; tick < maxTicks; tick += 1) {
    if (stop(events, sim.getSnapshot())) break
    events.push(...sim.step(commands))
  }
  return events
}

it('seeds four tanks at their starts and automatically drives wingmen to lock and fire', () => {
  const sim = makeSquadSim({
    phase: {
      objectives: [{ type: 'destroy-quota', enemyKinds: ['skitter'], count: 6 }],
      spawn: {
        type: 'swarm',
        quotaByKind: { skitter: 6, perch: 0 },
        volatileChance: 0,
        activeCap: { high: 6, low: 6 },
        spawnIntervalTicks: 2,
      },
    },
  })
  const initial = sim.getSnapshot()
  expect(initial.tanks.map((tank) => [tank.participantId, tank.role, tank.x, tank.z])).toEqual([
    ['p0', 'player', 0, 2],
    ['p1', 'ally', -2, 4],
    ['p2', 'ally', 2, 4],
    ['p3', 'ally', 0, 5],
  ])
  startPlaying(sim)
  const events = runUntil(sim, () => false, 240)
  const wingmanShots = events.filter((event) => event.type === 'shot-fired' && ['p1', 'p2', 'p3'].includes(event.ownerId))
  expect(wingmanShots.length).toBeGreaterThan(0)
  expect(events.some((event) => event.type === 'enemy-killed')).toBe(true)
  expect(sim.getHud().allies.map((ally) => ally.name)).toEqual(['Alpha', 'Bravo', 'Charlie'])
})

it('wingman kills count toward the quota, score and phase clear, and clearing restores all four tanks', () => {
  const sim = makeSquadSim({
    tuning: { swarm: { skitter: { contactDamage: 0 } } },
  })
  startPlaying(sim)
  sim.hurt('p1', 30)
  expect(sim.getSnapshot().tanks[1].hp).toBe(70)

  const events = runUntil(sim, (current) => current.some((event) => event.type === 'phase-cleared'))
  const kills = events.filter((event) => event.type === 'enemy-killed')
  expect(kills).toHaveLength(3)
  for (const kill of kills) expect(kill).toMatchObject({ points: 10 })
  const cleared = events.find((event) => event.type === 'phase-cleared')
  if (cleared?.type !== 'phase-cleared') throw new Error('missing phase-cleared')
  expect(cleared).toMatchObject({ phaseId: 'swarm', clearBonus: 250 })
  expect(cleared.timeBonus).toBeGreaterThan(0)
  expect(cleared.score).toBe(30 + cleared.timeBonus + 250)
  expect(events.some((event) => event.type === 'shot-fired' && ['p1', 'p2', 'p3'].includes(event.ownerId))).toBe(true)
  expect(events.some((event) => event.type === 'phase-intro' && event.phaseId === 'mini-boss')).toBe(true)

  const after = sim.getSnapshot()
  expect(after.phase).toMatchObject({ id: 'mini-boss', stage: 'intro' })
  expect(after.tanks).toHaveLength(4)
  for (const tank of after.tanks) {
    expect(tank).toMatchObject({
      hp: 100,
      maxHp: 100,
      alive: true,
      weapon: 'cannon',
      ammo: null,
      heading: 0,
    })
  }
  expect(after.tanks.map((tank) => [tank.x, tank.z])).toEqual([
    [0, 2],
    [-2, 4],
    [2, 4],
    [0, 5],
  ])
})

it('lets wingmen trigger volatile chain reactions that count for the team', () => {
  const sim = makeSquadSim({
    level: {
      arena: { width: 8, depth: 8 },
      tankStart: { x: 0, z: 0 },
      allyStarts: [{ x: -1.5, z: 1 }, { x: 1.5, z: 1 }, { x: 0, z: 2 }],
    },
    phase: {
      objectives: [{ type: 'destroy-quota', enemyKinds: ['skitter'], count: 2 }],
      spawn: {
        type: 'swarm',
        quotaByKind: { skitter: 2, perch: 0 },
        volatileChance: 1,
        activeCap: { high: 4, low: 4 },
        spawnIntervalTicks: 1,
      },
    },
    tuning: { swarm: { skitter: { contactDamage: 0 } } },
  })
  startPlaying(sim)
  const events = runUntil(sim, (current) => current.some((event) => event.type === 'phase-cleared'))
  const kills = events.filter((event) => event.type === 'enemy-killed')
  expect(kills).toHaveLength(2)
  for (const kill of kills) expect(kill).toMatchObject({ volatile: true, points: 25 })
  expect(events.some((event) => event.type === 'explosion')).toBe(true)
  const cleared = events.find((event) => event.type === 'phase-cleared')
  if (cleared?.type !== 'phase-cleared') throw new Error('missing phase-cleared')
  expect(cleared.score).toBe(50 + cleared.timeBonus + cleared.clearBonus)
})

it('never damages a wingman with the player\'s shots even when it stands in the line of fire', () => {
  const sim = makeSquadSim({
    allyCount: 1,
    level: {
      arena: { width: 60, depth: 50 },
      tankStart: { x: 0, z: 10 },
      allyStarts: [{ x: 0, z: 5 }],
    },
    phase: {
      objectives: [{ type: 'destroy-quota', enemyKinds: ['skitter'], count: 1 }],
      spawn: {
        type: 'swarm',
        quotaByKind: { skitter: 0, perch: 0 },
        volatileChance: 0,
        activeCap: { high: 2, low: 2 },
        spawnIntervalTicks: 1,
      },
    },
  })
  startPlaying(sim)
  const events: SimEvent[] = []
  for (let tick = 0; tick < 20; tick += 1) {
    events.push(...sim.step({ p0: FIRE, p1: NONE }))
  }
  expect(events.some((event) => event.type === 'tank-damaged' && event.participantId === 'p1')).toBe(false)
  expect(sim.getSnapshot().tanks[1]).toMatchObject({ hp: 100, alive: true })
  expect(sim.getSnapshot().tanks[0].weapon).toBe('cannon')
})

it('does not let wingmen collect pickups; the player still collects the same pickup', () => {
  const sim = makeSquadSim({
    allyCount: 1,
    level: {
      arena: { width: 60, depth: 50 },
      tankStart: { x: 0, z: 10 },
      allyStarts: [{ x: 4, z: 10 }],
    },
    phase: {
      objectives: [{ type: 'destroy-quota', enemyKinds: ['skitter'], count: 1 }],
      spawn: {
        type: 'swarm',
        quotaByKind: { skitter: 0, perch: 0 },
        volatileChance: 0,
        activeCap: { high: 2, low: 2 },
        spawnIntervalTicks: 1,
      },
    },
  })
  startPlaying(sim)
  sim.drop('rotary', 4, 10)
  for (let tick = 0; tick < 5; tick += 1) {
    sim.step({ p0: NONE, p1: NONE })
  }
  expect(sim.getSnapshot().pickups).toHaveLength(1)
  expect(sim.getSnapshot().tanks[0]).toMatchObject({ weapon: 'cannon', ammo: null })
  expect(sim.getSnapshot().tanks[1]).toMatchObject({ weapon: 'cannon', ammo: null })

  for (let tick = 0; tick < 60; tick += 1) sim.step({ p0: RIGHT, p1: NONE })
  expect(sim.getSnapshot().tanks[0].heading).toBeCloseTo(Math.PI / 2, 5)
  const collectEvents: SimEvent[] = []
  for (let tick = 0; tick < 90 && sim.getSnapshot().tanks[0].weapon === 'cannon'; tick += 1) {
    collectEvents.push(...sim.step({ p0: FORWARD, p1: NONE }))
  }
  expect(collectEvents.some((event) => event.type === 'pickup-collected')).toBe(true)
  expect(sim.getSnapshot().tanks[0]).toMatchObject({ weapon: 'rotary', ammo: 150 })
  expect(sim.getSnapshot().pickups).toEqual([])
  expect(sim.getSnapshot().tanks[1].weapon).toBe('cannon')
})

it('counts wingman deaths separately, leaves the timer alone and respawns the wingman after 300 ticks', () => {
  const sim = makeSquadSim({
    level: { arena: { width: 60, depth: 50 }, tankStart: { x: 0, z: 10 }, allyStarts: [{ x: -4, z: 19 }, { x: 4, z: 19 }, { x: 0, z: 22 }] },
    phase: {
      timerSec: 7,
      objectives: [{ type: 'destroy-quota', enemyKinds: ['skitter'], count: 1 }],
      spawn: {
        type: 'swarm',
        quotaByKind: { skitter: 0, perch: 0 },
        volatileChance: 0,
        activeCap: { high: 2, low: 2 },
        spawnIntervalTicks: 1,
      },
    },
  })
  startPlaying(sim)
  const timerBefore = sim.getSnapshot().phase!.timerTicks
  const killEvents = sim.hurt('p1', 150)
  expect(killEvents.some((event) => event.type === 'tank-destroyed' && event.participantId === 'p1')).toBe(true)
  expect(sim.getSnapshot().phase?.timerTicks).toBe(timerBefore)
  expect(sim.getSnapshot().tanks[1]).toMatchObject({
    participantId: 'p1',
    hp: 0,
    alive: false,
    weapon: 'cannon',
    ammo: null,
    respawnTicks: 300,
  })
  expect(sim.getHud().allies).toEqual([
    { participantId: 'p1', name: 'Alpha', hp: 0, maxHp: 100, alive: false, respawnTicks: 300 },
    { participantId: 'p2', name: 'Bravo', hp: 100, maxHp: 100, alive: true, respawnTicks: 0 },
    { participantId: 'p3', name: 'Charlie', hp: 100, maxHp: 100, alive: true, respawnTicks: 0 },
  ])

  const events: SimEvent[] = []
  let ticks = 0
  let respawnAtTick = -1
  let respawnedTank: ReturnType<GameSim['getSnapshot']>['tanks'][number] | null = null
  while (!events.some((event) => event.type === 'run-ended') && ticks < 500) {
    const stepEvents = sim.step()
    ticks += 1
    events.push(...stepEvents)
    if (respawnAtTick < 0 && stepEvents.some((event) => event.type === 'tank-respawned' && event.participantId === 'p1')) {
      respawnAtTick = ticks
      respawnedTank = sim.getSnapshot().tanks[1]
    }
  }
  const respawn = events.find((event) => event.type === 'tank-respawned' && event.participantId === 'p1')
  expect(respawn).toMatchObject({ type: 'tank-respawned', participantId: 'p1', x: -4, z: 19 })
  expect(respawnAtTick).toBe(300)
  expect(respawnedTank).toMatchObject({
    participantId: 'p1',
    alive: true,
    hp: 100,
    maxHp: 100,
    weapon: 'cannon',
    ammo: null,
    invulnTicks: 60,
  })
  expect(respawnedTank!.z).toBeLessThanOrEqual(19)
  expect(respawnedTank!.z).toBeGreaterThan(18.7)
  const final = sim.getSnapshot()
  expect(final.ended).toBe(true)
  expect(sim.getResult()).toMatchObject({ outcome: 'run-over', deaths: 0, allyDeaths: 1 })
  expect(final.phase?.timerTicks).toBe(0)

  // The timer only ticked down by elapsed ticks, never by the 300-tick player penalty.
  expect(ticks).toBe(420)
})

it('keeps the player penalty (-5s) and 120-tick respawn unchanged with a squad', () => {
  const sim = makeSquadSim({
    level: { arena: { width: 60, depth: 50 }, tankStart: { x: 0, z: 10 }, allyStarts: [{ x: -4, z: 19 }, { x: 4, z: 19 }, { x: 0, z: 22 }] },
    phase: {
      objectives: [{ type: 'destroy-quota', enemyKinds: ['skitter'], count: 1 }],
      spawn: {
        type: 'swarm',
        quotaByKind: { skitter: 0, perch: 0 },
        volatileChance: 0,
        activeCap: { high: 2, low: 2 },
        spawnIntervalTicks: 1,
      },
    },
  })
  startPlaying(sim)
  const timerBefore = sim.getSnapshot().phase!.timerTicks
  sim.hurt('p0', 150)
  expect(sim.getSnapshot().phase?.timerTicks).toBe(timerBefore - 300)
  expect(sim.getSnapshot().tanks[0]).toMatchObject({ alive: false, hp: 0, respawnTicks: 120 })

  const events: SimEvent[] = []
  for (let tick = 0; tick < 120; tick += 1) events.push(...sim.step())
  expect(events.some((event) => event.type === 'tank-respawned' && event.participantId === 'p0')).toBe(true)
  expect(sim.getSnapshot().tanks[0]).toMatchObject({ alive: true, hp: 100, weapon: 'cannon', ammo: null, x: 0, z: 10 })
  expect(sim.getSnapshot().tanks[1].alive).toBe(true)
})

it('spreads all three wingmen into distinct flank positions around the boss instead of clumping', () => {
  const sim = makeSquadSim({
    level: {
      arena: { width: 60, depth: 50 },
      tankStart: { x: 0, z: 12 },
      allyStarts: [{ x: -3, z: 12 }, { x: 3, z: 12 }, { x: 0, z: 15 }],
    },
    phase: {
      id: 'boss',
      kind: 'boss',
      title: 'Boss',
      intro: { text: 'Boss', durationTicks: 1 },
      timerSec: 60,
      objectives: [{ type: 'defeat-boss', bossKind: 'mini-boss', hp: 5000 }],
      spawn: { type: 'boss', bossKind: 'mini-boss', start: { x: 0, z: 0 } },
    },
    tuning: {
      miniBoss: {
        sweep: { windupTicks: 9999, radius: 0.01, damage: 0 },
      },
    },
  })
  startPlaying(sim)
  for (let tick = 0; tick < 300; tick += 1) sim.step({ p0: NONE })
  const allies = sim.getSnapshot().tanks.filter((tank) => tank.role === 'ally' && tank.alive)
  expect(allies).toHaveLength(3)
  let minimumSeparation = Number.POSITIVE_INFINITY
  for (let i = 0; i < allies.length; i += 1) {
    for (let j = i + 1; j < allies.length; j += 1) {
      const first = allies[i]!
      const second = allies[j]!
      minimumSeparation = Math.min(minimumSeparation, Math.hypot(first.x - second.x, first.z - second.z))
    }
  }
  expect(minimumSeparation).toBeGreaterThan(3.5)
})

it('keeps wingmen at a safe standoff from the player and boss', () => {
  const sim = makeSquadSim({
    level: {
      arena: { width: 60, depth: 50 },
      tankStart: { x: 0, z: 12 },
      allyStarts: [{ x: -3, z: 12 }, { x: 3, z: 12 }, { x: 0, z: 15 }],
    },
    phase: {
      id: 'boss',
      kind: 'boss',
      title: 'Boss',
      intro: { text: 'Boss', durationTicks: 1 },
      timerSec: 60,
      objectives: [{ type: 'defeat-boss', bossKind: 'boss', hp: 9000 }],
      spawn: { type: 'boss', bossKind: 'boss', start: { x: 0, z: -12 } },
      onClear: [],
      onFail: 'end-run',
    },
  })
  startPlaying(sim)
  for (let tick = 0; tick < 900; tick += 1) sim.step({ p0: NONE })

  const snapshot = sim.getSnapshot()
  const player = snapshot.tanks.find((tank) => tank.role === 'player')!
  const boss = snapshot.enemies.find((enemy) => enemy.kind === 'boss')!
  const allies = snapshot.tanks.filter((tank) => tank.role === 'ally' && tank.alive)

  for (const ally of allies) {
    expect(Math.hypot(ally.x - player.x, ally.z - player.z)).toBeGreaterThanOrEqual(5)
    expect(Math.hypot(ally.x - boss.x, ally.z - boss.z)).toBeGreaterThanOrEqual(9)
  }
})

it('keeps wingmen separated when a boss pushes the fight into an arena corner', () => {
  const sim = makeSquadSim({
    level: {
      arena: { width: 24, depth: 24 },
      tankStart: { x: 0, z: -7 },
      allyStarts: [{ x: -3, z: -7 }, { x: 3, z: -7 }, { x: 0, z: -4 }],
    },
    phase: {
      id: 'boss',
      kind: 'boss',
      title: 'Boss',
      intro: { text: 'Boss', durationTicks: 1 },
      timerSec: 60,
      objectives: [{ type: 'defeat-boss', bossKind: 'mini-boss', hp: 5000 }],
      spawn: { type: 'boss', bossKind: 'mini-boss', start: { x: 10, z: 10 } },
    },
    tuning: {
      miniBoss: {
        sweep: { windupTicks: 9999, radius: 0.01, damage: 0 },
      },
    },
  })
  startPlaying(sim)
  for (let tick = 0; tick < 700; tick += 1) sim.step({ p0: NONE })

  const snapshot = sim.getSnapshot()
  const player = snapshot.tanks.find((tank) => tank.role === 'player')!
  const boss = snapshot.enemies.find((enemy) => enemy.kind === 'mini-boss')!
  const allies = snapshot.tanks.filter((tank) => tank.role === 'ally' && tank.alive)

  expect(allies).toHaveLength(3)
  for (let i = 0; i < allies.length; i += 1) {
    const ally = allies[i]!
    expect(Math.hypot(ally.x - player.x, ally.z - player.z)).toBeGreaterThanOrEqual(5)
    expect(Math.hypot(ally.x - boss.x, ally.z - boss.z)).toBeGreaterThanOrEqual(6)
    for (let j = i + 1; j < allies.length; j += 1) {
      const other = allies[j]!
      expect(Math.hypot(ally.x - other.x, ally.z - other.z)).toBeGreaterThanOrEqual(2.5)
    }
  }
})

it('keeps wingmen within the arena and outside collision blockers while attacking', () => {
  const sim = makeSquadSim({
    level: {
      arena: { width: 24, depth: 24 },
      tankStart: { x: 0, z: 7 },
      allyStarts: [{ x: -3, z: 7 }, { x: 3, z: 7 }, { x: 0, z: 8.5 }],
      collision: { blockers: [{ x: 0, z: 2, radius: 1.5 }] },
    },
    phase: {
      objectives: [{ type: 'destroy-quota', enemyKinds: ['skitter'], count: 5 }],
      spawn: {
        type: 'swarm',
        quotaByKind: { skitter: 5, perch: 0 },
        volatileChance: 0,
        activeCap: { high: 5, low: 5 },
        spawnIntervalTicks: 2,
      },
    },
    tuning: { swarm: { skitter: { contactDamage: 0 } } },
  })
  startPlaying(sim)
  const shape = { halfWidth: DEFAULT_TUNING.tank.halfWidth, halfLength: DEFAULT_TUNING.tank.halfLength }
  for (let tick = 0; tick < 250; tick += 1) {
    sim.step()
    const snapshot = sim.getSnapshot()
    for (const tank of snapshot.tanks) {
      const sin = Math.abs(Math.sin(tank.heading))
      const cos = Math.abs(Math.cos(tank.heading))
      expect(Math.abs(tank.x)).toBeLessThanOrEqual(12 - (shape.halfWidth * cos + shape.halfLength * sin) + 1e-6)
      expect(Math.abs(tank.z)).toBeLessThanOrEqual(12 - (shape.halfWidth * sin + shape.halfLength * cos) + 1e-6)
      const blockerGap = closestPointOnBox(tank, shape, 0, 2).distance
      expect(blockerGap).toBeGreaterThanOrEqual(1.5 - 1e-6)
    }
  }
})

it('does not drive into or push the player while following formation', () => {
  const base = makeTestLevel()
  const level = makeTestLevel({
    phases: [{
      ...base.phases[0]!,
      objectives: [{ type: 'destroy-quota', enemyKinds: ['skitter'], count: 100 }],
      spawn: {
        type: 'swarm',
        quotaByKind: { skitter: 0, perch: 0 },
        volatileChance: 0,
        activeCap: { high: 4, low: 2 },
        spawnIntervalTicks: 10000,
      },
    }],
  })
  const sim = new GameSim({ level, mode: PVE_MODE, participants: makeTestParticipants(3), seed: 7 })
  startPlaying(sim)
  const shape = { halfWidth: DEFAULT_TUNING.tank.halfWidth, halfLength: DEFAULT_TUNING.tank.halfLength }
  let maxPlayerPush = 0
  let playerOverlapTicks = 0
  for (let tick = 0; tick < 300; tick += 1) {
    const before = sim.getSnapshot()
    const command: InputCommand = tick < 100
      ? { ...NONE, forward: true }
      : tick < 200
        ? { ...NONE, forward: true, right: true }
        : { ...NONE, forward: true, left: true }
    sim.step({ p0: command })
    const after = sim.getSnapshot()
    const buildingBlockers = after.destructibles
      .filter((destructible) => destructible.kind === 'hero-building' && !destructible.destroyed)
      .map((destructible) => {
        const def = level.heroBuildings[destructible.defIndex]!
        return { x: def.x, z: def.z, halfWidth: def.width / 2, halfDepth: def.depth / 2 }
      })
    const expected = stepTankMovement(
      before.tanks[0]!,
      command,
      SIM_DT,
      DEFAULT_TUNING.tank,
      level.arena,
      level.collision.blockers,
      buildingBlockers,
    )
    maxPlayerPush = Math.max(maxPlayerPush, Math.hypot(after.tanks[0]!.x - expected.x, after.tanks[0]!.z - expected.z))
    for (const ally of after.tanks.slice(1)) {
      if (boxOverlap(after.tanks[0]!, shape, ally, shape).overlap > 1e-6) playerOverlapTicks += 1
    }
  }
  expect(maxPlayerPush).toBeLessThan(0.01)
  expect(playerOverlapTicks).toBe(0)
})

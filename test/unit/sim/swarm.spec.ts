import { expect, it } from 'vitest'
import { GameSim } from '~/game/state'
import type { GameSimOptions } from '~/game/state'
import { PVE_MODE } from '~/game/modes/pve'
import { DEFAULT_TUNING } from '~/game/config'
import { SeededRng } from '~/game/rng'
import { SwarmDirector } from '~/game/systems/swarm'
import type { SwarmEnemy } from '~/game/systems/swarm'
import type { InputCommand, LevelDefinition, PhaseDefinition, SimEvent, SimSnapshot } from '~/game/types'
import { makeTestLevel, makeTestParticipants } from '../helpers/testLevel'

const NONE: InputCommand = { forward: false, reverse: false, left: false, right: false, fire: false, pause: false }

function makeSwarmPhase(overrides: Partial<PhaseDefinition> = {}): PhaseDefinition {
  return {
    id: 'swarm',
    kind: 'swarm',
    title: 'Test Swarm',
    intro: { text: 'Swarm', durationTicks: 1 },
    timerSec: 30,
    objectives: [{ type: 'destroy-quota', enemyKinds: ['skitter'], count: 2 }],
    spawn: {
      type: 'swarm',
      quotaByKind: { skitter: 2, perch: 0 },
      volatileChance: 0,
      activeCap: { high: 4, low: 4 },
      spawnIntervalTicks: 1,
    },
    onClear: [],
    onFail: 'end-run',
    ...overrides,
  }
}

function makeSwarmSim(opts: {
  phase?: Partial<PhaseDefinition>
  level?: Partial<LevelDefinition>
  tuning?: GameSimOptions['tuning']
} = {}): GameSim {
  const basePhases = makeTestLevel().phases
  const phases = [makeSwarmPhase(opts.phase), basePhases[1], basePhases[2]] as PhaseDefinition[]
  const level = makeTestLevel({ allyStarts: [], ...opts.level, phases: opts.level?.phases ?? phases })
  return new GameSim({ level, mode: PVE_MODE, participants: makeTestParticipants(0), tuning: opts.tuning })
}

function autoPlay(
  sim: GameSim,
  stop: (events: SimEvent[], snapshot: SimSnapshot) => boolean,
  maxTicks = 1200,
): SimEvent[] {
  const events: SimEvent[] = []
  for (let tick = 0; tick < maxTicks; tick += 1) {
    const snapshot = sim.getSnapshot()
    if (snapshot.ended || stop(events, snapshot)) break
    const tank = snapshot.tanks[0]
    const command: InputCommand = { ...NONE }
    if (tank.alive) {
      const enemies = snapshot.enemies.filter((enemy) => enemy.alive)
      if (enemies.length > 0) {
        const target = [...enemies].sort((a, b) => {
          const da = Math.hypot(a.x - tank.x, a.z - tank.z)
          const db = Math.hypot(b.x - tank.x, b.z - tank.z)
          return da - db || (a.id < b.id ? -1 : 1)
        })[0]!
        const desired = Math.atan2(target.x - tank.x, -(target.z - tank.z))
        let diff = desired - tank.heading
        while (diff > Math.PI) diff -= Math.PI * 2
        while (diff < -Math.PI) diff += Math.PI * 2
        if (diff > 0.01) command.right = true
        else if (diff < -0.01) command.left = true
        command.fire = tank.lockTargetId !== null
      }
    }
    events.push(...sim.step({ p0: command }))
  }
  return events
}

it('starts spawning only after the intro and the phase-started tick', () => {
  const sim = makeSwarmSim({
    phase: {
      intro: { text: 'Swarm', durationTicks: 3 },
      objectives: [{ type: 'destroy-quota', enemyKinds: ['skitter'], count: 1 }],
      spawn: {
        type: 'swarm',
        quotaByKind: { skitter: 1, perch: 0 },
        volatileChance: 0,
        activeCap: { high: 4, low: 4 },
        spawnIntervalTicks: 1,
      },
    },
  })
  sim.step()
  sim.step()
  expect(sim.getSnapshot().enemies).toEqual([])
  const started = sim.step()
  expect(started.map((event) => event.type)).toContain('phase-started')
  expect(sim.getSnapshot().phase?.stage).toBe('playing')
  expect(sim.getSnapshot().enemies).toEqual([])
  sim.step()
  expect(sim.getSnapshot().enemies).toHaveLength(1)
  expect(sim.getSnapshot().enemies[0]).toMatchObject({ kind: 'skitter', hp: 20, maxHp: 20, volatile: false, alive: true })
})

it('kills quota enemies, scores them, pays clear + time bonuses and advances to the mini-boss intro', () => {
  const sim = makeSwarmSim()
  const events = autoPlay(sim, (current) => current.some((event) => event.type === 'phase-cleared'))
  const kills = events.filter((event) => event.type === 'enemy-killed')
  expect(kills).toHaveLength(2)
  for (const kill of kills) {
    expect(kill).toMatchObject({ type: 'enemy-killed', kind: 'skitter', volatile: false, points: 10 })
  }
  const cleared = events.find((event) => event.type === 'phase-cleared')
  expect(cleared).toMatchObject({ type: 'phase-cleared', phaseIndex: 0, phaseId: 'swarm', clearBonus: 250 })
  if (cleared?.type !== 'phase-cleared') throw new Error('missing phase-cleared')
  expect(cleared.timeBonus).toBeGreaterThan(0)
  expect(cleared.score).toBe(20 + cleared.timeBonus + 250)
  expect(events.some((event) => event.type === 'phase-intro' && event.phaseId === 'mini-boss')).toBe(true)
  expect(sim.getSnapshot().phase).toMatchObject({ id: 'mini-boss', stage: 'intro' })
  expect(sim.getSnapshot().score).toBe(20 + cleared.timeBonus + 250)
  expect(sim.getSnapshot().tanks[0]).toMatchObject({ hp: 100, weapon: 'cannon', ammo: null, alive: true })
})

it('chain-reacts volatile enemies within the chain radius and scores each volatile kill', () => {
  const sim = makeSwarmSim({
    level: { arena: { width: 8, depth: 8 }, tankStart: { x: 0, z: 0 } },
    phase: {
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
  const events = autoPlay(sim, (current) => current.some((event) => event.type === 'phase-cleared'))
  const kills = events.filter((event) => event.type === 'enemy-killed')
  expect(kills).toHaveLength(2)
  for (const kill of kills) expect(kill).toMatchObject({ volatile: true, points: 25 })
  const explosions = events.filter((event) => event.type === 'explosion')
  expect(explosions.length).toBeGreaterThanOrEqual(1)
  expect(explosions[0]).toMatchObject({ radius: DEFAULT_TUNING.swarm.volatile.chainRadius })
  const cleared = events.find((event) => event.type === 'phase-cleared')
  if (cleared?.type !== 'phase-cleared') throw new Error('missing phase-cleared')
  expect(cleared.score).toBe(50 + cleared.timeBonus + cleared.clearBonus)
})

it('spawns exactly quotaByKind total enemies with the configured active cap and volatile chance', () => {
  const spawn = {
    type: 'swarm' as const,
    quotaByKind: { skitter: 3, perch: 2 },
    volatileChance: 0.5,
    activeCap: { high: 2, low: 1 },
    spawnIntervalTicks: 1,
  }
  const director = new SwarmDirector(spawn, 'high')
  const rng = new SeededRng(7)
  const level = makeTestLevel()
  const enemies: SwarmEnemy[] = []
  const spawned: SwarmEnemy[] = []
  const activeCounts: number[] = []
  for (let tick = 0; tick < 100; tick += 1) {
    director.stepSpawn({ enemies, rng, level, tuning: DEFAULT_TUNING })
    activeCounts.push(enemies.length)
    while (enemies.length > 0) spawned.push(enemies.pop()!)
  }
  expect(spawned.filter((enemy) => enemy.kind === 'skitter')).toHaveLength(3)
  expect(spawned.filter((enemy) => enemy.kind === 'perch')).toHaveLength(2)
  expect(spawned).toHaveLength(5)
  expect(spawned.every((enemy) => typeof enemy.volatile === 'boolean')).toBe(true)
  expect(Math.max(...activeCounts)).toBeLessThanOrEqual(spawn.activeCap.high)
  expect(director.remainingTotal).toBe(0)
  director.stepSpawn({ enemies, rng, level, tuning: DEFAULT_TUNING })
  expect(enemies).toHaveLength(0)
})

it('spreads perch spawns away from identical fixed corner points inside the arena', () => {
  const spawn = {
    type: 'swarm' as const,
    quotaByKind: { skitter: 0, perch: 2 },
    volatileChance: 0,
    activeCap: { high: 2, low: 2 },
    spawnIntervalTicks: 1,
  }
  const director = new SwarmDirector(spawn, 'high')
  const rng = new SeededRng(7)
  const level = makeTestLevel({ arena: { width: 60, depth: 50 } })
  const enemies: SwarmEnemy[] = []
  const spawned: SwarmEnemy[] = []
  for (let tick = 0; tick < 10; tick += 1) {
    director.stepSpawn({ enemies, rng, level, tuning: DEFAULT_TUNING })
    while (enemies.length > 0) spawned.push(enemies.pop()!)
  }
  const perches = spawned.filter((enemy) => enemy.kind === 'perch')
  expect(perches).toHaveLength(2)
  const basePoints = [[-20, -15], [20, -15], [-20, 15], [20, 15]]
  for (const perch of perches) {
    expect(Number.isFinite(perch.x)).toBe(true)
    expect(Number.isFinite(perch.z)).toBe(true)
    expect(Math.abs(perch.x)).toBeLessThanOrEqual(29)
    expect(Math.abs(perch.z)).toBeLessThanOrEqual(24)
    expect(basePoints.some(([x, z]) => Math.abs(perch.x - x!) < 1e-6 && Math.abs(perch.z - z!) < 1e-6)).toBe(false)
  }
  expect(perches[0]!.x !== perches[1]!.x || perches[0]!.z !== perches[1]!.z).toBe(true)
})

it('does not spawn a new perch on or beside a live perch', () => {
  const spawn = {
    type: 'swarm' as const,
    quotaByKind: { skitter: 0, perch: 4 },
    volatileChance: 0,
    activeCap: { high: 4, low: 4 },
    spawnIntervalTicks: 1,
  }
  const director = new SwarmDirector(spawn, 'high')
  const rng = new SeededRng(23)
  const level = makeTestLevel({ arena: { width: 60, depth: 50 } })
  const enemies: SwarmEnemy[] = []

  for (let tick = 0; tick < 4; tick += 1) director.stepSpawn({ enemies, rng, level, tuning: DEFAULT_TUNING })

  const perches = enemies.filter((enemy) => enemy.kind === 'perch')
  expect(perches).toHaveLength(4)
  for (let i = 0; i < perches.length; i += 1) {
    for (let j = i + 1; j < perches.length; j += 1) {
      expect(Math.hypot(perches[i]!.x - perches[j]!.x, perches[i]!.z - perches[j]!.z)).toBeGreaterThanOrEqual(8)
    }
  }
})

it('moves a corner perch away from its spawn instead of remaining fixed', () => {
  const sim = makeSwarmSim({
    phase: {
      objectives: [{ type: 'destroy-quota', enemyKinds: ['perch'], count: 1 }],
      spawn: {
        type: 'swarm',
        quotaByKind: { skitter: 0, perch: 1 },
        volatileChance: 0,
        activeCap: { high: 1, low: 1 },
        spawnIntervalTicks: 1,
      },
    },
  })
  for (let tick = 0; tick < 3; tick += 1) sim.step()
  const initial = sim.getSnapshot().enemies.find((enemy) => enemy.kind === 'perch')!
  for (let tick = 0; tick < 240; tick += 1) sim.step()
  const moved = sim.getSnapshot().enemies.find((enemy) => enemy.id === initial.id)
  expect(moved).toBeTruthy()
  expect(Math.hypot(moved!.x - initial.x, moved!.z - initial.z)).toBeGreaterThan(3)
})

it('emits an enemy-attack event for Perch shots', () => {
  const sim = makeSwarmSim({
    phase: {
      objectives: [{ type: 'destroy-quota', enemyKinds: ['perch'], count: 1 }],
      spawn: {
        type: 'swarm',
        quotaByKind: { skitter: 0, perch: 1 },
        volatileChance: 0,
        activeCap: { high: 1, low: 1 },
        spawnIntervalTicks: 1,
      },
    },
  })
  let attack: SimEvent | undefined
  for (let tick = 0; tick < 60 && !attack; tick += 1) {
    attack = sim.step().find((event) => event.type === 'enemy-attack')
  }
  expect(attack).toMatchObject({ type: 'enemy-attack', attack: 'projectile' })
  if (attack?.type === 'enemy-attack') expect(attack.id).toMatch(/^e-/)
})

it('emits Skitter contact attack events even when invulnerability suppresses the damage', () => {
  const sim = makeSwarmSim({
    level: { arena: { width: 4, depth: 4 }, tankStart: { x: 0, z: 0 } },
    phase: {
      objectives: [{ type: 'destroy-quota', enemyKinds: ['skitter'], count: 1 }],
      spawn: {
        type: 'swarm',
        quotaByKind: { skitter: 1, perch: 0 },
        volatileChance: 0,
        activeCap: { high: 1, low: 1 },
        spawnIntervalTicks: 1,
      },
    },
    tuning: {
      tank: { hitInvulnTicks: 300 },
      swarm: { skitter: { speed: 50, contactDamage: 10, contactCooldownTicks: 1 } },
    },
  })
  const events: SimEvent[] = []
  for (let tick = 0; tick < 60; tick += 1) {
    events.push(...sim.step())
    if (events.filter((event) => event.type === 'enemy-attack').length >= 2) break
  }
  const attacks = events.filter((event) => event.type === 'enemy-attack')
  expect(attacks.length).toBeGreaterThanOrEqual(2)
  expect(attacks[0]).toMatchObject({ attack: 'contact' })
  expect(events.filter((event) => event.type === 'tank-damaged')).toHaveLength(1)
})

it('drops a Rotary pickup at the configured kill milestone on the dead enemy position', () => {
  const sim = makeSwarmSim({ tuning: { swarm: { rotaryMilestones: [1] } } })
  const events = autoPlay(sim, (current) => current.some((event) => event.type === 'phase-cleared'))
  const spawned = events.filter((event) => event.type === 'pickup-spawned')
  expect(spawned).toHaveLength(1)
  expect(spawned[0]).toMatchObject({ type: 'pickup-spawned', kind: 'rotary' })
  const firstKill = events.find((event) => event.type === 'enemy-killed')
  if (spawned[0]?.type !== 'pickup-spawned' || firstKill?.type !== 'enemy-killed') throw new Error('missing events')
  expect(spawned[0].x).toBe(firstKill.x)
  expect(spawned[0].z).toBe(firstKill.z)
  expect(sim.getSnapshot().pickups).toEqual([])
})

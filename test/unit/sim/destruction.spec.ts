import { expect, it } from 'vitest'
import { GameSim } from '~/game/state'
import type { GameSimOptions } from '~/game/state'
import { PVE_MODE } from '~/game/modes/pve'
import type { InputCommand, LevelDefinition, PhaseDefinition, SimEvent } from '~/game/types'
import { makeTestLevel, makeTestParticipants } from '../helpers/testLevel'

const NONE: InputCommand = { forward: false, reverse: false, left: false, right: false, fire: false, pause: false }
const FIRE: InputCommand = { ...NONE, fire: true }

class DropSim extends GameSim {
  drop(kind: 'rotary' | 'siege-rocket', x: number, z: number) {
    const events: SimEvent[] = []
    this.spawnPickup(kind, x, z, events)
    return events
  }
}

function quietSwarm(overrides: Partial<PhaseDefinition> = {}): PhaseDefinition {
  return {
    id: 'quiet',
    kind: 'swarm',
    title: 'Quiet',
    intro: { text: 'Quiet', durationTicks: 1 },
    timerSec: 30,
    objectives: [{ type: 'destroy-quota', enemyKinds: ['skitter'], count: 1 }],
    spawn: {
      type: 'swarm',
      quotaByKind: { skitter: 0, perch: 0 },
      volatileChance: 0,
      activeCap: { high: 2, low: 2 },
      spawnIntervalTicks: 1,
    },
    onClear: [],
    onFail: 'end-run',
    ...overrides,
  }
}

function makeQuietSim(opts: {
  level?: Partial<LevelDefinition>
  phase?: Partial<PhaseDefinition>
  tuning?: GameSimOptions['tuning']
  withDrop?: boolean
} = {}): GameSim {
  const level = makeTestLevel({
    allyStarts: [],
    tankStart: { x: 0, z: 10 },
    ...opts.level,
    phases: [quietSwarm(opts.phase)],
  })
  const options = {
    level,
    mode: PVE_MODE,
    participants: makeTestParticipants(0),
    tuning: opts.tuning,
  }
  return opts.withDrop ? new DropSim(options) : new GameSim(options)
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

function runSteps(sim: GameSim, ticks: number, command: InputCommand): SimEvent[] {
  const events: SimEvent[] = []
  for (let tick = 0; tick < ticks; tick += 1) events.push(...sim.step({ p0: command }))
  return events
}

it('destroys a prop once with a direct shot and awards 5 points', () => {
  const sim = makeQuietSim({
    level: {
      props: [{ id: 'prop-ahead', kind: 'crate', x: 0, z: 5, radius: 1.2, hp: 10 }],
    },
  })
  startPlaying(sim)
  const events: SimEvent[] = [...sim.step({ p0: FIRE })]
  for (let tick = 0; tick < 40 && !events.some((event) => event.type === 'prop-destroyed'); tick += 1) {
    events.push(...sim.step({ p0: NONE }))
  }
  const destroyed = events.filter((event) => event.type === 'prop-destroyed')
  expect(destroyed).toHaveLength(1)
  expect(destroyed[0]).toMatchObject({ type: 'prop-destroyed', id: 'prop-ahead', defIndex: 0, x: 0, z: 5, points: 5 })
  expect(sim.getSnapshot().score).toBe(5)
  expect(sim.getSnapshot().destructibles.find((entry) => entry.id === 'prop-ahead')).toMatchObject({ destroyed: true, hp: 0 })
})

it('destroys props once with a Siege Rocket explosion and scores each prop', () => {
  const sim = makeQuietSim({
    withDrop: true,
    level: {
      props: [
        { id: 'prop-a', kind: 'crate', x: 0, z: 5, radius: 1.2, hp: 100 },
        { id: 'prop-b', kind: 'sign', x: 3, z: 5, radius: 1, hp: 100 },
      ],
    },
  }) as DropSim
  startPlaying(sim)
  sim.drop('siege-rocket', 0, 10)
  sim.step({ p0: NONE })
  expect(sim.getSnapshot().tanks[0]).toMatchObject({ weapon: 'siege-rocket', ammo: 3 })

  const events: SimEvent[] = [...sim.step({ p0: FIRE })]
  for (let tick = 0; tick < 60 && events.filter((event) => event.type === 'prop-destroyed').length < 2; tick += 1) {
    events.push(...sim.step({ p0: NONE }))
  }
  const destroyed = events.filter((event) => event.type === 'prop-destroyed')
  expect(destroyed).toHaveLength(2)
  expect(new Set(destroyed.map((event) => (event as { id: string }).id))).toEqual(new Set(['prop-a', 'prop-b']))
  for (const event of destroyed) expect(event).toMatchObject({ points: 5 })
  expect(events.some((event) => event.type === 'explosion')).toBe(true)
  expect(sim.getSnapshot().score).toBe(10)
  for (const prop of sim.getSnapshot().destructibles.filter((entry) => entry.kind === 'prop')) {
    expect(prop.destroyed).toBe(true)
  }
})

it('collapses the on-damage hero building exactly when its HP reaches zero, not before', () => {
  const sim = makeQuietSim()
  startPlaying(sim)
  const towerId = 'test-tower-2'
  let sawDamagedButStanding = false
  const events: SimEvent[] = []
  for (let tick = 0; tick < 140; tick += 1) {
    events.push(...sim.step({ p0: tick < 30 ? FIRE : NONE }))
    const tower = sim.getSnapshot().destructibles.find((entry) => entry.id === towerId)!
    if (tower.hp > 0 && tower.hp < tower.maxHp) {
      expect(tower.destroyed).toBe(false)
      sawDamagedButStanding = true
    }
    if (tower.destroyed) break
  }
  expect(sawDamagedButStanding).toBe(true)
  const tower = sim.getSnapshot().destructibles.find((entry) => entry.id === towerId)!
  expect(tower).toMatchObject({ destroyed: true, hp: 0 })
  const collapses = events.filter((event) => event.type === 'building-collapsed')
  expect(collapses).toHaveLength(1)
  expect(collapses[0]).toMatchObject({ id: towerId, defIndex: 2, points: 200 })
  expect(sim.getSnapshot().score).toBe(200)
  expect(sim.getSnapshot().destructibles.find((entry) => entry.id === 'test-tower-0')).toMatchObject({ destroyed: false })
  expect(sim.getSnapshot().destructibles.find((entry) => entry.id === 'test-tower-1')).toMatchObject({ destroyed: false })
})

it('executes phase onClear effects generically using the configured building index', () => {
  const bossPhase: PhaseDefinition = {
    id: 'mini-boss',
    kind: 'boss',
    title: 'Mini-boss',
    intro: { text: 'Boss', durationTicks: 1 },
    timerSec: 30,
    objectives: [{ type: 'defeat-boss', bossKind: 'mini-boss', hp: 20 }],
    spawn: { type: 'boss', bossKind: 'mini-boss', start: { x: 0, z: 8 } },
    onClear: [{ type: 'collapse-hero-building', buildingIndex: 1 }],
    onFail: 'end-run',
  }
  const level = makeTestLevel({ allyStarts: [], tankStart: { x: 0, z: 10 }, phases: [bossPhase] })
  const sim = new GameSim({ level, mode: PVE_MODE, participants: makeTestParticipants(0) })
  startPlaying(sim)
  const events: SimEvent[] = []
  for (let tick = 0; tick < 120 && !sim.getSnapshot().ended; tick += 1) {
    events.push(...sim.step({ p0: FIRE }))
  }
  const collapses = events.filter((event) => event.type === 'building-collapsed')
  expect(collapses).toEqual([expect.objectContaining({ defIndex: 1, points: 200 })])
  const order = events.map((event) => event.type)
  expect(order.indexOf('building-collapsed')).toBeLessThan(order.indexOf('phase-cleared'))
  expect(order.slice(-2)).toEqual(['phase-cleared', 'run-ended'])
  const destructibles = sim.getSnapshot().destructibles
  expect(destructibles.find((entry) => entry.id === 'test-tower-1')).toMatchObject({ destroyed: true })
  expect(destructibles.find((entry) => entry.id === 'test-tower-0')).toMatchObject({ destroyed: false })
  expect(destructibles.find((entry) => entry.id === 'test-tower-2')).toMatchObject({ destroyed: false })
  expect(sim.getResult()?.score).toBe(1000 + 200 + events.find((event) => event.type === 'phase-cleared' && 'timeBonus' in event)!.timeBonus + 1000)
})

it('executes objective onEscalate effects once at the crossing tick and leaves the on-damage tower alone', () => {
  const bossPhase: PhaseDefinition = {
    id: 'boss',
    kind: 'boss',
    title: 'Boss',
    intro: { text: 'Boss', durationTicks: 1 },
    timerSec: 30,
    objectives: [{
      type: 'defeat-boss',
      bossKind: 'boss',
      hp: 100,
      escalateAtHpFraction: 0.5,
      onEscalate: [{ type: 'collapse-hero-building', buildingIndex: 0 }],
    }],
    spawn: { type: 'boss', bossKind: 'boss', start: { x: 0, z: 8 } },
    onClear: [],
    onFail: 'end-run',
  }
  const level = makeTestLevel({ allyStarts: [], tankStart: { x: 0, z: 10 }, phases: [bossPhase] })
  const sim = new GameSim({
    level,
    mode: PVE_MODE,
    participants: makeTestParticipants(0),
    tuning: { weapons: { cannon: { damage: 60 } } },
  })
  startPlaying(sim)
  const events: SimEvent[] = []
  for (let tick = 0; tick < 120 && !sim.getSnapshot().ended; tick += 1) {
    events.push(...sim.step({ p0: FIRE }))
    const collapses = events.filter((event) => event.type === 'building-collapsed')
    if (collapses.length > 0 && sim.getSnapshot().enemies[0]?.alive) break
  }
  const firstHitCollapses = events.filter((event) => event.type === 'building-collapsed')
  expect(firstHitCollapses).toEqual([expect.objectContaining({ defIndex: 0, points: 200 })])
  expect(sim.getSnapshot().enemies[0]).toMatchObject({ hp: 40, alive: true })
  expect(sim.getSnapshot().destructibles.find((entry) => entry.id === 'test-tower-0')).toMatchObject({ destroyed: true })
  expect(sim.getSnapshot().destructibles.find((entry) => entry.id === 'test-tower-1')).toMatchObject({ destroyed: false })
  expect(sim.getSnapshot().destructibles.find((entry) => entry.id === 'test-tower-2')).toMatchObject({ destroyed: false })

  for (let tick = 0; tick < 60 && !sim.getSnapshot().ended; tick += 1) events.push(...sim.step({ p0: FIRE }))
  expect(events.filter((event) => event.type === 'building-collapsed')).toHaveLength(1)
})

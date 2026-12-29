import { expect, it } from 'vitest'
import { GameSim } from '~/game/state'
import { PVE_MODE, createSquadParticipants } from '~/game/modes/pve'
import { CITY_LEVEL } from '~/game/levels/city'
import type { GameModeDefinition, LevelDefinition, Participant, SimEvent } from '~/game/types'
import { makeTestLevel, makeTestParticipants } from '../helpers/testLevel'

function makeSingleLevel(overrides: Partial<LevelDefinition> = {}): LevelDefinition {
  return makeTestLevel({ allyStarts: [], ...overrides })
}

function makeSim(levelOverrides: Partial<LevelDefinition> = {}, opts: { mode?: GameModeDefinition; participants?: Participant[] } = {}): GameSim {
  const level = makeSingleLevel(levelOverrides)
  return new GameSim({
    level,
    mode: opts.mode ?? PVE_MODE,
    participants: opts.participants ?? makeTestParticipants(0),
  })
}

function advanceToPlaying(sim: GameSim): SimEvent[] {
  const events: SimEvent[] = []
  let guard = 0
  while (sim.getSnapshot().phase?.stage !== 'playing' && !sim.getSnapshot().ended && guard < 100) {
    events.push(...sim.step())
    guard += 1
  }
  return events
}

class ClearableSim extends GameSim {
  forceClear(): SimEvent[] {
    const events: SimEvent[] = []
    this.completePhase(events)
    return events
  }
}

function makeClearableSim(levelOverrides: Partial<LevelDefinition> = {}): ClearableSim {
  return new ClearableSim({ level: makeSingleLevel(levelOverrides), mode: PVE_MODE, participants: makeTestParticipants(0) })
}

it('validates mode, level definitions and participants with clear errors', () => {
  const level = makeTestLevel()
  const participants = makeTestParticipants(3)

  expect(() => new GameSim({ level, mode: { ...PVE_MODE, kind: 'pvp' }, participants })).toThrow(/PvE/i)
  expect(() => new GameSim({ level, mode: { ...PVE_MODE, winCondition: 'eliminate' }, participants })).toThrow(/Unsupported|mode/i)
  expect(() => new GameSim({ level, mode: { ...PVE_MODE, participants: { ...PVE_MODE.participants, max: 2 } }, participants })).toThrow(/Too many participants/i)
  expect(() => new GameSim({
    level: makeTestLevel({ allyStarts: [] }),
    mode: PVE_MODE,
    participants: [{ id: 'p0', slot: 0, control: 'local-human' }, { id: 'p1', slot: 1, control: 'remote-human' }],
  })).toThrow(/Unsupported participant control|remote-human/i)
  expect(() => new GameSim({
    level: makeTestLevel({ allyStarts: [{ x: 0, z: 1 }] }),
    mode: PVE_MODE,
    participants: [{ id: 'p1', slot: 1, control: 'ai' }],
  })).toThrow(/local-human/i)
  expect(() => new GameSim({
    level: makeTestLevel({ allyStarts: [] }),
    mode: PVE_MODE,
    participants: [{ id: 'p0', slot: 0, control: 'local-human' }, { id: 'p0', slot: 1, control: 'ai' }],
  })).toThrow(/Duplicate participant id/i)
  expect(() => new GameSim({ level: makeTestLevel(), mode: PVE_MODE, participants: makeTestParticipants(0) })).toThrow(/wingman|ally/i)

  const badObjective = makeTestLevel({ allyStarts: [] })
  badObjective.phases[0].objectives = [{ type: 'survive', count: 1 } as never]
  expect(() => new GameSim({ level: badObjective, mode: PVE_MODE, participants: makeTestParticipants(0) })).toThrow(/objective/i)

  const badSpawn = makeTestLevel({ allyStarts: [] })
  badSpawn.phases[0].spawn = { ...badSpawn.phases[0].spawn, type: 'waves' } as never
  expect(() => new GameSim({ level: badSpawn, mode: PVE_MODE, participants: makeTestParticipants(0) })).toThrow(/spawn/i)

  const badEffect = makeTestLevel({ allyStarts: [] })
  badEffect.phases[1].onClear = [{ type: 'open-gate', buildingIndex: 0 } as never]
  expect(() => new GameSim({ level: badEffect, mode: PVE_MODE, participants: makeTestParticipants(0) })).toThrow(/effect/i)

  const badFail = makeTestLevel({ allyStarts: [] })
  badFail.phases[0].onFail = 'respawn' as never
  expect(() => new GameSim({ level: badFail, mode: PVE_MODE, participants: makeTestParticipants(0) })).toThrow(/onFail|fail/i)
})

it('seeds the city squad with four tanks and three ally HUD entries', () => {
  const sim = new GameSim({ level: CITY_LEVEL, mode: PVE_MODE, participants: createSquadParticipants() })
  const snapshot = sim.getSnapshot()
  expect(snapshot.phase).toMatchObject({ index: 0, id: 'swarm', kind: 'swarm', stage: 'intro', title: 'Swarm' })
  expect(snapshot.tanks.map((tank) => [tank.participantId, tank.role, tank.displayName])).toEqual([
    ['p0', 'player', 'Player'],
    ['p1', 'ally', 'Alpha'],
    ['p2', 'ally', 'Bravo'],
    ['p3', 'ally', 'Charlie'],
  ])
  expect(snapshot.tanks[0]).toMatchObject({ x: 0, z: 26, heading: 0, hp: 100, maxHp: 100, alive: true, weapon: 'cannon', ammo: null })
  expect(snapshot.tanks[1]).toMatchObject({ x: -5, z: 27, heading: 0 })
  expect(sim.getHud().allies.map((ally) => ally.name)).toEqual(['Alpha', 'Bravo', 'Charlie'])
})

it('blocks movement during the intro and starts the phase on the transition tick', () => {
  const sim = makeSim()
  const startZ = sim.getSnapshot().tanks[0].z
  const forward = { forward: true, reverse: false, left: false, right: false, fire: false, pause: false }

  const first = sim.step({ p0: forward })
  expect(sim.getSnapshot().phase?.stage).toBe('intro')
  expect(first.map((event) => event.type)).toEqual(['phase-intro'])
  expect(sim.getSnapshot().tanks[0].z).toBe(startZ)
  expect(sim.getSnapshot().phase?.timerTicks).toBe(600)

  const second = sim.step({ p0: forward })
  expect(second.map((event) => event.type)).toEqual(['phase-started'])
  expect(sim.getSnapshot().phase?.stage).toBe('playing')
  expect(sim.getSnapshot().phase?.timerTicks).toBe(600)
  expect(sim.getSnapshot().tanks[0].z).toBe(startZ)
  expect(second[0]).toMatchObject({ type: 'phase-started', phaseIndex: 0, phaseId: 'swarm', timerTicks: 600 })

  sim.step({ p0: forward })
  expect(sim.getSnapshot().tanks[0].z).toBeLessThan(startZ)
  expect(sim.getSnapshot().phase?.timerTicks).toBe(599)
})

it('ends the run as Run Over when the timer reaches zero before processing that tick', () => {
  const phase = makeTestLevel().phases[0]
  const sim = makeSim({ phases: [{ ...phase, timerSec: 1, intro: { text: 'Fast', durationTicks: 1 } }] })
  const startZ = sim.getSnapshot().tanks[0].z
  expect(sim.getResult()).toBeNull()
  sim.step()
  expect(sim.getSnapshot().phase).toMatchObject({ stage: 'playing', timerTicks: 60 })

  const forward = { forward: true, reverse: false, left: false, right: false, fire: false, pause: false }
  for (let index = 0; index < 59; index += 1) sim.step({ p0: forward })
  expect(sim.getSnapshot().phase?.timerTicks).toBe(1)
  expect(sim.getResult()).toBeNull()

  const finalEvents = sim.step({ p0: forward })
  expect(finalEvents.map((event) => event.type)).toEqual(['run-ended'])
  expect(sim.getSnapshot().ended).toBe(true)
  expect(sim.getSnapshot().phase?.timerTicks).toBe(0)
  expect(sim.getSnapshot().tanks[0].z).toBeCloseTo(startZ - 59 * (8 / 60), 6)
  const result = sim.getResult()
  expect(result).toMatchObject({ outcome: 'run-over', phaseId: 'swarm', phaseIndex: 0, deaths: 0, allyDeaths: 0 })
  expect(sim.getHud().stage).toBe('results')
  const endedTick = sim.getSnapshot().tick
  expect(sim.step()).toEqual([])
  expect(sim.getSnapshot().tick).toBe(endedTick)
})

it('clears a non-final phase with time and clear bonuses, resetting tanks and advancing to the next intro', () => {
  const sim = makeClearableSim()
  advanceToPlaying(sim)
  sim.step({ p0: { forward: true, reverse: false, left: false, right: false, fire: false, pause: false } })
  const timerBefore = sim.getSnapshot().phase!.timerTicks
  const events = sim.forceClear()
  expect(events.map((event) => event.type)).toEqual(['phase-cleared', 'phase-intro'])
  const timeBonus = Math.floor(timerBefore / 60) * 10
  expect(events[0]).toMatchObject({ type: 'phase-cleared', phaseIndex: 0, phaseId: 'swarm', timeBonus, clearBonus: 250, score: timeBonus + 250 })
  expect(events[1]).toMatchObject({ type: 'phase-intro', phaseIndex: 1, phaseId: 'mini-boss' })
  const snapshot = sim.getSnapshot()
  expect(snapshot.phase).toMatchObject({ index: 1, id: 'mini-boss', stage: 'intro', timerTicks: 600 })
  expect(snapshot.score).toBe(timeBonus + 250)
  expect(snapshot.tanks[0]).toMatchObject({ x: 0, z: 10, heading: 0, hp: 100, alive: true, weapon: 'cannon', ammo: null })
  expect(snapshot.enemies).toEqual([])
  expect(snapshot.projectiles).toEqual([])
  expect(snapshot.pickups).toEqual([])
  const duringIntro = sim.step()
  expect(duringIntro.some((event) => event.type === 'phase-intro')).toBe(false)
})

it('clears the final phase with no clear bonus, adds the win bonus and ends the run as a win', () => {
  const phase = makeTestLevel().phases[0]
  const sim = makeClearableSim({ phases: [{ ...phase, timerSec: 2, intro: { text: 'Final', durationTicks: 1 } }] })
  advanceToPlaying(sim)
  const events = sim.forceClear()
  expect(events.map((event) => event.type)).toEqual(['phase-cleared', 'run-ended'])
  expect(events[0]).toMatchObject({ type: 'phase-cleared', phaseIndex: 0, clearBonus: 0, timeBonus: 20, score: 20 })
  expect(sim.getSnapshot().ended).toBe(true)
  expect(sim.getResult()).toMatchObject({ outcome: 'win', phaseId: 'swarm', phaseIndex: 0, score: 1020 })
  expect(events[1]).toMatchObject({ type: 'run-ended', result: { outcome: 'win', score: 1020 } })
  expect(sim.getHud().stage).toBe('results')
  expect(sim.forceClear()).toEqual([])
})

it('returns immutable snapshots and a HUD matching the snapshot', () => {
  const sim = makeSim()
  advanceToPlaying(sim)
  const snapshot = sim.getSnapshot()
  const hud = sim.getHud()
  expect(hud).toMatchObject({
    score: snapshot.score,
    phaseIndex: snapshot.phase?.index,
    phaseCount: 3,
    phaseKind: 'swarm',
    phaseLabel: 'Test Swarm',
    stage: 'playing',
    timerTicks: snapshot.phase?.timerTicks,
    quotaRemaining: 2,
    bossHp: null,
    bossMaxHp: null,
    tankHp: 100,
    tankMaxHp: 100,
    alive: true,
    weapon: 'cannon',
    ammo: null,
    lockTargetId: null,
    allies: [],
  })
  snapshot.tanks[0].x = 999
  snapshot.phase!.timerTicks = -1
  expect(sim.getSnapshot().tanks[0].x).not.toBe(999)
  expect(sim.getSnapshot().phase?.timerTicks).toBeGreaterThanOrEqual(0)
  expect(() => JSON.stringify(sim.getSnapshot())).not.toThrow()
})

import { expect, it } from 'vitest'
import { GameSim } from '~/game/state'
import type { GameSimOptions } from '~/game/state'
import { PVE_MODE } from '~/game/modes/pve'
import { DEFAULT_TUNING } from '~/game/config'
import type { InputCommand, LevelDefinition, PhaseDefinition, SimEvent } from '~/game/types'
import { makeTestLevel, makeTestParticipants } from '../helpers/testLevel'

const NONE: InputCommand = { forward: false, reverse: false, left: false, right: false, fire: false, pause: false }
const FORWARD: InputCommand = { ...NONE, forward: true }

function lethalPhase(timerSec = 30): PhaseDefinition {
  return {
    id: 'swarm',
    kind: 'swarm',
    title: 'Danger',
    intro: { text: 'Danger', durationTicks: 1 },
    timerSec,
    objectives: [{ type: 'destroy-quota', enemyKinds: ['skitter'], count: 1 }],
    spawn: {
      type: 'swarm',
      quotaByKind: { skitter: 1, perch: 0 },
      volatileChance: 0,
      activeCap: { high: 1, low: 1 },
      spawnIntervalTicks: 1,
    },
    onClear: [],
    onFail: 'end-run',
  }
}

const dangerTuning = {
  tank: { hitInvulnTicks: 1, respawnInvulnTicks: 2, playerRespawnTicks: 3, playerRespawnPenaltyTicks: 300 },
  swarm: {
    skitter: { hp: 20, speed: 50, contactDamage: 50, contactCooldownTicks: 1, radius: 0.8, aimRadius: 1.1, aimHeight: 0.8 },
  },
}

class DropSim extends GameSim {
  drop(kind: 'rotary' | 'siege-rocket', x: number, z: number) {
    const events: SimEvent[] = []
    this.spawnPickup(kind, x, z, events)
    return events
  }
}

function makeDangerSim(opts: { timerSec?: number; tuning?: GameSimOptions['tuning'] } = {}): DropSim {
  const level = makeTestLevel({
    allyStarts: [],
    arena: { width: 8, depth: 8 },
    tankStart: { x: 0, z: 0 },
    phases: [lethalPhase(opts.timerSec), ...makeTestLevel().phases.slice(1)],
  })
  const tuning = opts.tuning ?? dangerTuning
  return new DropSim({ level, mode: PVE_MODE, participants: makeTestParticipants(0), tuning })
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

it('damages, kills and respawns the local human with a one-time -5s penalty and respawn invulnerability', () => {
  const sim = makeDangerSim()
  startPlaying(sim)

  const events: SimEvent[] = []
  let guard = 0
  let timerBeforeDeathTick = 0
  while (!events.some((event) => event.type === 'tank-destroyed') && guard < 200) {
    timerBeforeDeathTick = sim.getSnapshot().phase!.timerTicks
    events.push(...sim.step({ p0: FORWARD }))
    guard += 1
  }
  expect(events.filter((event) => event.type === 'tank-destroyed')).toHaveLength(1)
  expect(events.filter((event) => event.type === 'tank-damaged').length).toBeGreaterThanOrEqual(2)
  expect(events.find((event) => event.type === 'tank-destroyed')).toMatchObject({ type: 'tank-destroyed', participantId: 'p0' })

  const dead = sim.getSnapshot()
  const deadTimer = Math.max(0, timerBeforeDeathTick - 1 - 300)
  expect(dead.tanks[0]).toMatchObject({ participantId: 'p0', hp: 0, alive: false, weapon: 'cannon', ammo: null, respawnTicks: 3 })
  expect(dead.phase?.timerTicks).toBe(deadTimer)
  expect(deadTimer).toBeGreaterThan(1000)
  expect(dead.ended).toBe(false)

  // While dead, input is ignored and pickups placed on the corpse are not collected.
  const x = dead.tanks[0].x
  const z = dead.tanks[0].z
  sim.drop('rotary', x, z)
  const deadTick = sim.step({ p0: FORWARD })
  expect(sim.getSnapshot().tanks[0].x).toBe(x)
  expect(sim.getSnapshot().tanks[0].z).toBe(z)
  expect(sim.getSnapshot().tanks[0].alive).toBe(false)
  expect(sim.getSnapshot().pickups).toHaveLength(1)
  expect(deadTick.some((event) => event.type === 'pickup-collected')).toBe(false)

  const respawnEvents: SimEvent[] = []
  let respawnGuard = 0
  while (!respawnEvents.some((event) => event.type === 'tank-respawned') && respawnGuard < 20) {
    respawnEvents.push(...sim.step({ p0: NONE }))
    respawnGuard += 1
  }
  expect(respawnEvents.some((event) => event.type === 'tank-respawned' && event.participantId === 'p0')).toBe(true)
  expect(sim.getSnapshot().tanks[0]).toMatchObject({
    hp: 100,
    maxHp: 100,
    alive: true,
    x: 0,
    z: 0,
    heading: 0,
    weapon: 'cannon',
    ammo: null,
    invulnTicks: 2,
  })
  // The run is still active and the timer penalty was only applied once (later ticks subtract 1 each).
  expect(sim.getSnapshot().ended).toBe(false)
  expect(sim.getSnapshot().phase?.timerTicks).toBeGreaterThan(deadTimer - 10)
  expect(sim.getSnapshot().phase?.timerTicks).toBeLessThan(deadTimer)
})

it('applies the timer penalty to zero and ends the run as Run Over on the next tick during respawn', () => {
  const sim = makeDangerSim({ timerSec: 1 })
  startPlaying(sim)
  const events: SimEvent[] = []
  let guard = 0
  while (!events.some((event) => event.type === 'run-ended') && guard < 20) {
    events.push(...sim.step({ p0: NONE }))
    guard += 1
  }
  expect(events.some((event) => event.type === 'tank-destroyed')).toBe(true)
  expect(events.at(-1)?.type).toBe('run-ended')
  expect(sim.getResult()).toMatchObject({ outcome: 'run-over', phaseId: 'swarm', phaseIndex: 0 })
  expect(sim.getSnapshot().ended).toBe(true)
  expect(sim.getSnapshot().tanks[0].alive).toBe(false)
  expect(sim.getHud().stage).toBe('results')
})

import { expect, it } from 'vitest'
import { GameSim } from '~/game/state'
import { PVE_MODE } from '~/game/modes/pve'
import type { InputCommand, LevelDefinition } from '~/game/types'
import { makeTestLevel, makeTestParticipants } from '../helpers/testLevel'

const NONE: InputCommand = { forward: false, reverse: false, left: false, right: false, fire: false, pause: false }
const FORWARD: InputCommand = { ...NONE, forward: true }
const REVERSE: InputCommand = { ...NONE, reverse: true }
const LEFT: InputCommand = { ...NONE, left: true }
const RIGHT: InputCommand = { ...NONE, right: true }

function makeSim(overrides: Partial<LevelDefinition> = {}): GameSim {
  const level = makeTestLevel({ allyStarts: [], ...overrides })
  return new GameSim({
    level,
    mode: PVE_MODE,
    participants: makeTestParticipants(0),
  })
}

function startPlaying(sim: GameSim): void {
  let guard = 0
  while (sim.getSnapshot().phase?.stage !== 'playing' && guard < 100) {
    sim.step()
    guard += 1
  }
}

function inputFor(sim: GameSim, command: InputCommand): void {
  const tank = sim.getSnapshot().tanks[0]
  sim.step({ [tank.participantId]: command })
}

it('turns right by 90 degrees per second (30 ticks = pi/4) and left the opposite way', () => {
  const sim = makeSim()
  startPlaying(sim)
  for (let index = 0; index < 30; index += 1) inputFor(sim, RIGHT)
  const tank = sim.getSnapshot().tanks[0]
  expect(tank.heading).toBeCloseTo(Math.PI / 4, 6)
  expect(tank.x).toBeCloseTo(0, 6)
  expect(tank.z).toBeCloseTo(10, 6)

  for (let index = 0; index < 30; index += 1) inputFor(sim, LEFT)
  expect(sim.getSnapshot().tanks[0].heading).toBeCloseTo(0, 6)
})

it('drives forward and reverse along the heading at configured speeds', () => {
  const sim = makeSim()
  startPlaying(sim)
  for (let index = 0; index < 60; index += 1) inputFor(sim, FORWARD)
  expect(sim.getSnapshot().tanks[0].x).toBeCloseTo(0, 6)
  expect(sim.getSnapshot().tanks[0].z).toBeCloseTo(2, 6)

  for (let index = 0; index < 60; index += 1) inputFor(sim, REVERSE)
  expect(sim.getSnapshot().tanks[0].z).toBeCloseTo(7, 6)
})

it('curves when driving and turning together, and cancels opposite inputs', () => {
  const sim = makeSim()
  startPlaying(sim)
  for (let index = 0; index < 60; index += 1) inputFor(sim, { ...FORWARD, right: true })
  const curved = sim.getSnapshot().tanks[0]
  expect(curved.heading).toBeCloseTo(Math.PI / 2, 6)
  expect(curved.x).toBeGreaterThan(0)
  expect(curved.z).toBeLessThan(10)

  const before = { x: curved.x, z: curved.z, heading: curved.heading }
  for (let index = 0; index < 20; index += 1) inputFor(sim, { ...FORWARD, reverse: true, left: true, right: true })
  const after = sim.getSnapshot().tanks[0]
  expect(after.x).toBeCloseTo(before.x, 6)
  expect(after.z).toBeCloseTo(before.z, 6)
  expect(after.heading).toBeCloseTo(before.heading, 6)
})

it('clamps the tank to the arena bounds minus its collision extents and ignores unknown participants', () => {
  const sim = makeSim({ arena: { width: 6, depth: 6 }, tankStart: { x: 0, z: 0 } })
  startPlaying(sim)
  for (let index = 0; index < 200; index += 1) sim.step({ ghost: FORWARD })
  expect(sim.getSnapshot().tanks[0]).toMatchObject({ x: 0, z: 0 })

  for (let index = 0; index < 200; index += 1) inputFor(sim, FORWARD)
  const tank = sim.getSnapshot().tanks[0]
  expect(tank.x).toBeCloseTo(0, 6)
  expect(tank.z).toBeCloseTo(-(3 - 2.2), 6)
})

it('resolves circular blocker collisions without entering the blocker', () => {
  const sim = makeSim({
    collision: { blockers: [{ x: 0, z: 6, radius: 2 }] },
    tankStart: { x: 0, z: 10 },
  })
  startPlaying(sim)
  for (let index = 0; index < 120; index += 1) inputFor(sim, FORWARD)
  const tank = sim.getSnapshot().tanks[0]
  const distance = Math.hypot(tank.x - 0, tank.z - 6)
  expect(distance).toBeGreaterThanOrEqual(3.3 - 1e-6)
  expect(tank.z).toBeGreaterThanOrEqual(9.3 - 1e-6)
})

import { expect, it } from 'vitest'
import { GameSim } from '~/game/state'
import type { GameSimOptions } from '~/game/state'
import { PVE_MODE } from '~/game/modes/pve'
import { DEFAULT_TUNING } from '~/game/config'
import { applyPickup } from '~/game/weapons'
import type { InputCommand, LevelDefinition, SimEvent } from '~/game/types'
import { makeTestLevel, makeTestParticipants } from '../helpers/testLevel'

const NONE: InputCommand = { forward: false, reverse: false, left: false, right: false, fire: false, pause: false }
const FIRE: InputCommand = { ...NONE, fire: true }

function quietLevel(overrides: Partial<LevelDefinition> = {}): LevelDefinition {
  const level = makeTestLevel({ allyStarts: [], ...overrides })
  if (!overrides.phases) {
    const swarm = level.phases[0]
    if (swarm.spawn.type === 'swarm') {
      swarm.spawn = { ...swarm.spawn, quotaByKind: { skitter: 0, perch: 0 } }
    }
  }
  return level
}

function startPlaying(sim: GameSim): void {
  let guard = 0
  while (sim.getSnapshot().phase?.stage !== 'playing' && guard < 100) {
    sim.step()
    guard += 1
  }
}

class DropSim extends GameSim {
  drop(kind: 'rotary' | 'siege-rocket', x: number, z: number) {
    const events: SimEvent[] = []
    this.spawnPickup(kind, x, z, events)
    return events
  }
}

function makeSim(options: Partial<GameSimOptions> & { level?: LevelDefinition } = {}): GameSim {
  const level = options.level ?? quietLevel()
  return new GameSim({
    level,
    mode: PVE_MODE,
    participants: makeTestParticipants(0),
    ...options,
  })
}

it('fires the cannon on a 20-tick cadence while Fire is held and never without Fire', () => {
  const idle = makeSim()
  startPlaying(idle)
  for (let index = 0; index < 30; index += 1) {
    expect(idle.step({ p0: NONE }).filter((event) => event.type === 'shot-fired')).toHaveLength(0)
  }

  const sim = makeSim()
  startPlaying(sim)
  const shots: number[] = []
  for (let index = 1; index <= 65; index += 1) {
    for (const event of sim.step({ p0: FIRE })) {
      if (event.type === 'shot-fired') {
        expect(event.ownerId).toBe('p0')
        expect(event.weapon).toBe('cannon')
        shots.push(index)
      }
    }
  }
  expect(shots).toEqual([1, 21, 41, 61])
  expect(sim.getSnapshot().tanks[0]).toMatchObject({ weapon: 'cannon', ammo: null })
})

it('snapshots projectiles with a heading aligned to the firing direction', () => {
  const sim = makeSim()
  startPlaying(sim)
  const RIGHT: InputCommand = { ...NONE, right: true }
  for (let tick = 0; tick < 30; tick += 1) sim.step({ p0: RIGHT })
  sim.step({ p0: FIRE })
  const projectile = sim.getSnapshot().projectiles[0]
  expect(projectile).toBeTruthy()
  expect(projectile!.heading).toBeCloseTo(Math.PI / 4, 5)
})

it('applies pickup effects: replacement, same-type ammo add and capped heal', () => {
  const target = { hp: 90, maxHp: 100, weapon: 'cannon' as const, ammo: null as number | null }
  applyPickup(target, 'rotary', DEFAULT_TUNING)
  expect(target).toEqual({ hp: 100, maxHp: 100, weapon: 'rotary', ammo: 150 })

  target.hp = 95
  target.ammo = 140
  applyPickup(target, 'rotary', DEFAULT_TUNING)
  expect(target).toEqual({ hp: 100, maxHp: 100, weapon: 'rotary', ammo: 290 })

  target.hp = 80
  applyPickup(target, 'siege-rocket', DEFAULT_TUNING)
  expect(target).toEqual({ hp: 95, maxHp: 100, weapon: 'siege-rocket', ammo: 3 })

  applyPickup(target, 'siege-rocket', DEFAULT_TUNING)
  expect(target).toMatchObject({ hp: 100, weapon: 'siege-rocket', ammo: 6 })
})

it('collects pickups only with the player, adds same-type ammo, replaces other types and falls back to cannon when ammo is spent', () => {
  const tuning = {
    ...DEFAULT_TUNING,
    weapons: {
      ...DEFAULT_TUNING.weapons,
      rotary: { ...DEFAULT_TUNING.weapons.rotary, ammo: 2, intervalTicks: 4 },
    },
  }
  const sim = new DropSim({ level: quietLevel(), mode: PVE_MODE, participants: makeTestParticipants(0), tuning })
  startPlaying(sim)
  const player = sim.getSnapshot().tanks[0]

  sim.drop('rotary', player.x, player.z)
  const first = sim.step({ p0: NONE })
  expect(first.filter((event) => event.type === 'pickup-collected')).toEqual([expect.objectContaining({ kind: 'rotary' })])
  expect(sim.getSnapshot().tanks[0]).toMatchObject({ weapon: 'rotary', ammo: 2 })
  expect(sim.getSnapshot().pickups).toEqual([])

  const types: string[] = []
  for (let index = 0; index < 9; index += 1) {
    for (const event of sim.step({ p0: FIRE })) {
      if (event.type === 'shot-fired') types.push(event.weapon)
    }
  }
  expect(types).toEqual(['rotary', 'rotary', 'cannon'])
  expect(sim.getSnapshot().tanks[0]).toMatchObject({ weapon: 'cannon', ammo: null })

  sim.drop('siege-rocket', player.x, player.z)
  sim.step({ p0: NONE })
  expect(sim.getSnapshot().tanks[0]).toMatchObject({ weapon: 'siege-rocket', ammo: 3 })
  sim.drop('siege-rocket', player.x, player.z)
  sim.step({ p0: NONE })
  expect(sim.getSnapshot().tanks[0]).toMatchObject({ weapon: 'siege-rocket', ammo: 6 })
})

it('expires ignored pickups after their TTL', () => {
  const tuning = {
    ...DEFAULT_TUNING,
    pickups: { ...DEFAULT_TUNING.pickups, ttlTicks: 3 },
  }
  const sim = new DropSim({ level: quietLevel(), mode: PVE_MODE, participants: makeTestParticipants(0), tuning })
  startPlaying(sim)
  sim.drop('rotary', 20, 20)
  expect(sim.getSnapshot().pickups).toHaveLength(1)
  for (let index = 0; index < 3; index += 1) sim.step({ p0: NONE })
  expect(sim.getSnapshot().pickups).toEqual([])
  expect(sim.getSnapshot().tanks[0]).toMatchObject({ weapon: 'cannon', ammo: null })
})

it('never damages squad allies with squad projectiles (friendly fire off)', () => {
  const level = quietLevel({
    allyStarts: [{ x: 0, z: 5 }],
    tankStart: { x: 0, z: 10 },
  })
  const participants = makeTestParticipants(1)
  const sim = new GameSim({ level, mode: PVE_MODE, participants })
  startPlaying(sim)
  for (let index = 0; index < 20; index += 1) {
    for (const event of sim.step({ p0: FIRE })) {
      expect(event.type === 'tank-damaged' && (event as { participantId?: string }).participantId === 'p1').toBe(false)
    }
  }
  expect(sim.getSnapshot().tanks[1].hp).toBe(100)
  expect(sim.getSnapshot().tanks[1].alive).toBe(true)
})

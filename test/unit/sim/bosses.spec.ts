import { expect, it } from 'vitest'
import { GameSim } from '~/game/state'
import type { GameSimOptions } from '~/game/state'
import { PVE_MODE } from '~/game/modes/pve'
import { DEFAULT_TUNING } from '~/game/config'
import { SeededRng } from '~/game/rng'
import { BossDirector } from '~/game/systems/bosses'
import type { HazardSnapshot, InputCommand, LevelDefinition, PhaseDefinition, SimEvent, SimSnapshot, TankSnapshot } from '~/game/types'
import { makeTestLevel, makeTestParticipants } from '../helpers/testLevel'

const NONE: InputCommand = { forward: false, reverse: false, left: false, right: false, fire: false, pause: false }
const FORWARD: InputCommand = { ...NONE, forward: true }
const FIRE: InputCommand = { ...NONE, fire: true }

function makeBossPhase(overrides: Partial<PhaseDefinition> = {}): PhaseDefinition {
  return {
    id: 'boss',
    kind: 'boss',
    title: 'Boss',
    intro: { text: 'Boss', durationTicks: 1 },
    timerSec: 30,
    objectives: [{ type: 'defeat-boss', bossKind: 'mini-boss', hp: 3000 }],
    spawn: { type: 'boss', bossKind: 'mini-boss', start: { x: 0, z: 0 } },
    onClear: [],
    onFail: 'end-run',
    ...overrides,
  }
}

function makeBossSim(opts: {
  phase?: Partial<PhaseDefinition>
  level?: Partial<LevelDefinition>
  tuning?: GameSimOptions['tuning']
  allyCount?: 0 | 1 | 2 | 3
} = {}): GameSim {
  const level = makeTestLevel({ allyStarts: [], ...opts.level, phases: [makeBossPhase(opts.phase)] })
  return new GameSim({
    level,
    mode: PVE_MODE,
    participants: makeTestParticipants(opts.allyCount ?? 0),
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

function stepUntil(
  sim: GameSim,
  stop: (events: SimEvent[], snapshot: SimSnapshot) => boolean,
  command: InputCommand | Record<string, InputCommand> = {},
  maxTicks = 400,
): { events: SimEvent[]; ticks: number } {
  const events: SimEvent[] = []
  let ticks = 0
  while (!stop(events, sim.getSnapshot()) && ticks < maxTicks) {
    const commands = 'p0' in command ? command as Record<string, InputCommand> : { p0: command as InputCommand }
    events.push(...sim.step(commands))
    ticks += 1
  }
  return { events, ticks }
}

it('spawns the boss with objective HP, aim radius/height, a HUD boss bar and a starting Siege Rocket', () => {
  const sim = makeBossSim({ phase: { spawn: { type: 'boss', bossKind: 'mini-boss', start: { x: 0, z: -10 } } } })
  expect(sim.getSnapshot().enemies).toEqual([])
  expect(sim.getSnapshot().phase?.bossHp).toBe(3000)
  expect(sim.getSnapshot().phase?.bossMaxHp).toBe(3000)
  const transition = startPlaying(sim)
  expect(transition.map((event) => event.type).slice(-2)).toEqual(['phase-started', 'pickup-spawned'])
  expect(transition.at(-1)).toMatchObject({ type: 'pickup-spawned', kind: 'siege-rocket', x: 0, z: -3.5 })
  const snapshot = sim.getSnapshot()
  expect(snapshot.enemies).toHaveLength(1)
  expect(snapshot.enemies[0]).toMatchObject({
    kind: 'mini-boss',
    x: 0,
    z: -10,
    hp: 3000,
    maxHp: 3000,
    aimRadius: 4,
    aimHeight: 5,
    alive: true,
    volatile: false,
  })
  expect(snapshot.phase).toMatchObject({ bossHp: 3000, bossMaxHp: 3000 })
  expect(sim.getHud()).toMatchObject({ bossHp: 3000, bossMaxHp: 3000 })
  expect(snapshot.pickups).toEqual([expect.objectContaining({ kind: 'siege-rocket', x: 0, z: -3.5 })])
  expect(Math.hypot(snapshot.pickups[0]!.x - snapshot.enemies[0]!.x, snapshot.pickups[0]!.z - snapshot.enemies[0]!.z))
    .toBeGreaterThan(snapshot.enemies[0]!.aimRadius)
})

it('places phase-start Siege Rocket pickups outside boss and mini-boss footprints toward the nearest tank', () => {
  for (const bossKind of ['mini-boss', 'boss'] as const) {
    const sim = makeBossSim({
      level: { tankStart: { x: 0, z: 18 } },
      phase: {
        objectives: [{ type: 'defeat-boss', bossKind, hp: 3000 }],
        spawn: { type: 'boss', bossKind, start: { x: 0, z: -16 } },
      },
    })
    startPlaying(sim)
    const snapshot = sim.getSnapshot()
    const boss = snapshot.enemies[0]!
    const pickup = snapshot.pickups[0]!
    expect(pickup.kind).toBe('siege-rocket')
    expect(pickup.x).toBe(0)
    expect(pickup.z).toBeGreaterThan(-16)
    expect(pickup.z).toBeLessThan(18)
    expect(Math.hypot(pickup.x - boss.x, pickup.z - boss.z)).toBeGreaterThan(boss.aimRadius)
    expect(Math.abs(pickup.x)).toBeLessThanOrEqual(30 - 2.5)
    expect(Math.abs(pickup.z)).toBeLessThanOrEqual(25 - 2.5)
  }
})

it('telegraphs attacks in snapshot.hazards for at least 45 ticks, damages a standing tank and clears hazards, while a moving tank can dodge', () => {
  const standing = makeBossSim({ phase: { spawn: { type: 'boss', bossKind: 'mini-boss', start: { x: 0, z: 0 } } } })
  startPlaying(standing)
  const first = standing.step()
  expect(first.some((event) => event.type === 'tank-damaged')).toBe(false)
  const attackEvent = first.find((event) => event.type === 'enemy-attack')
  expect(attackEvent).toMatchObject({ type: 'enemy-attack', id: 'boss-0', attack: 'sweep' })
  if (attackEvent?.type === 'enemy-attack') expect(attackEvent.durationTicks).toBeGreaterThanOrEqual(45)
  const hazards = standing.getSnapshot().hazards
  expect(hazards).toHaveLength(1)
  expect(hazards[0]).toMatchObject({ shape: 'circle', x: 0, z: 10, radius: DEFAULT_TUNING.miniBoss.sweep.radius })
  let activeTicks = 0
  let damageEvents: SimEvent[] = []
  for (let tick = 0; tick < 200; tick += 1) {
    const snapshot = standing.getSnapshot()
    if (snapshot.hazards.length === 0) break
    activeTicks += 1
    damageEvents.push(...standing.step())
  }
  expect(activeTicks).toBeGreaterThanOrEqual(45)
  expect(standing.getSnapshot().hazards).toEqual([])
  expect(damageEvents.some((event) => event.type === 'tank-damaged' && event.participantId === 'p0')).toBe(true)
  expect(damageEvents.find((event) => event.type === 'tank-damaged' && event.participantId === 'p0')).toMatchObject({ sourceId: 'boss-0' })
  expect(standing.getSnapshot().tanks[0].hp).toBe(100 - DEFAULT_TUNING.miniBoss.sweep.damage)

  const dodging = makeBossSim({ phase: { spawn: { type: 'boss', bossKind: 'mini-boss', start: { x: 0, z: 0 } } } })
  startPlaying(dodging)
  let seenHazard = false
  const dodgedEvents: SimEvent[] = []
  for (let tick = 0; tick < 200; tick += 1) {
    const snapshot = dodging.getSnapshot()
    if (seenHazard && snapshot.hazards.length === 0) break
    dodgedEvents.push(...dodging.step({ p0: FORWARD }))
    if (dodging.getSnapshot().hazards.length > 0) seenHazard = true
  }
  expect(seenHazard).toBe(true)
  expect(dodgedEvents.some((event) => event.type === 'tank-damaged' && event.participantId === 'p0')).toBe(false)
  expect(dodging.getSnapshot().tanks[0].hp).toBe(100)
})

it('anchors attacks on a living squad tank deterministically for the same seed', () => {
  const run = (seed: number) => {
    const sim = new GameSim({
      level: makeTestLevel({
        allyStarts: [{ x: -6, z: 10 }],
        phases: [makeBossPhase({ spawn: { type: 'boss', bossKind: 'mini-boss', start: { x: 0, z: 0 } } })],
      }),
      mode: PVE_MODE,
      participants: makeTestParticipants(1),
      seed,
    })
    startPlaying(sim)
    sim.step()
    const snapshot = sim.getSnapshot()
    return {
      hazard: snapshot.hazards[0]!,
      livingPositions: snapshot.tanks.filter((tank) => tank.alive).map((tank) => `${tank.x},${tank.z}`),
    }
  }
  const a = run(11)
  const b = run(11)
  expect(a.hazard).toEqual(b.hazard)
  expect(a.hazard).toBeDefined()
  expect(a.livingPositions).toContain(`${a.hazard.x},${a.hazard.z}`)
})

it('lets a wingman leave a telegraphed area and avoid its damage while the player stands in place', () => {
  const sim = makeBossSim({
    allyCount: 1,
    level: { tankStart: { x: 0, z: 10 }, allyStarts: [{ x: 0, z: 10 }] },
    phase: {
      objectives: [{ type: 'defeat-boss', bossKind: 'mini-boss', hp: 5000 }],
      spawn: { type: 'boss', bossKind: 'mini-boss', start: { x: 0, z: -2 } },
    },
    tuning: { wingman: { formationOffsets: [{ x: 0, z: 0 }] } },
  })
  startPlaying(sim)
  const events: SimEvent[] = []
  let firstHazard: HazardSnapshot | null = null
  let seen = false
  for (let tick = 0; tick < 200; tick += 1) {
    const before = sim.getSnapshot()
    if (seen && before.hazards.length === 0) break
    const stepEvents = sim.step()
    events.push(...stepEvents)
    const after = sim.getSnapshot()
    if (!firstHazard && after.hazards.length > 0) firstHazard = after.hazards[0]!
    if (after.hazards.length > 0) seen = true
  }
  expect(seen).toBe(true)
  expect(firstHazard).not.toBeNull()
  expect(events.some((event) => event.type === 'tank-damaged' && event.participantId === 'p1')).toBe(false)
  const ally = sim.getSnapshot().tanks[1]
  expect(ally.hp).toBe(100)
  expect(ally.alive).toBe(true)
  expect(Math.hypot(ally.x - firstHazard!.x, ally.z - firstHazard!.z)).toBeGreaterThan(firstHazard!.radius)
})

it('staggers the boss for 90 ticks on a Siege Rocket hit, interrupts its wind-up and clears hazards', () => {
  const sim = makeBossSim({
    level: { tankStart: { x: 0, z: 10 } },
    phase: { spawn: { type: 'boss', bossKind: 'mini-boss', start: { x: 0, z: 5.8 } } },
  })
  startPlaying(sim)
  const firstTick = sim.step({ p0: NONE })
  expect(firstTick.some((event) => event.type === 'pickup-collected')).toBe(true)
  expect(sim.getSnapshot().tanks[0]).toMatchObject({ weapon: 'siege-rocket', ammo: 3 })
  expect(sim.getSnapshot().hazards.length).toBeGreaterThan(0)

  const rocketTick = sim.step({ p0: FIRE })
  expect(rocketTick.some((event) => event.type === 'shot-fired' && event.weapon === 'siege-rocket')).toBe(true)
  const staggered = rocketTick.find((event) => event.type === 'boss-staggered')
  expect(staggered).toMatchObject({ ticks: 90 })
  expect(rocketTick.some((event) => event.type === 'tank-damaged')).toBe(false)
  expect(sim.getSnapshot().hazards).toEqual([])
  expect(sim.getSnapshot().enemies[0]).toMatchObject({ hp: 2750, alive: true })

  const duringStagger = stepUntil(
    sim,
    (events) => events.some((event) => event.type === 'tank-damaged'),
    NONE,
    85,
  )
  expect(duringStagger.events.some((event) => event.type === 'tank-damaged')).toBe(false)
  expect(sim.getSnapshot().hazards).toEqual([])
})

it('drops one Siege Rocket at phase start and once per HP threshold, then wins with boss bonus, time bonus and no 250 clear bonus', () => {
  const sim = makeBossSim({
    level: { tankStart: { x: 0, z: 10 } },
    phase: {
      objectives: [{ type: 'defeat-boss', bossKind: 'mini-boss', hp: 3000 }],
      spawn: { type: 'boss', bossKind: 'mini-boss', start: { x: 0, z: 0 } },
    },
    tuning: { weapons: { cannon: { damage: 700 } } },
  })
  const introEvents = startPlaying(sim)
  const allEvents: SimEvent[] = [...introEvents]
  for (let tick = 0; tick < 400 && !sim.getSnapshot().ended; tick += 1) {
    allEvents.push(...sim.step({ p0: FIRE }))
  }
  const drops = allEvents.filter((event) => event.type === 'pickup-spawned')
  expect(drops).toHaveLength(3)
  expect(new Set(drops.map((event) => (event as { id: string }).id)).size).toBe(3)
  for (const drop of drops) expect(drop).toMatchObject({ kind: 'siege-rocket' })
  const cleared = allEvents.find((event) => event.type === 'phase-cleared')
  if (cleared?.type !== 'phase-cleared') throw new Error('missing phase-cleared')
  expect(cleared).toMatchObject({ clearBonus: 0, phaseId: 'boss' })
  expect(cleared.timeBonus).toBeGreaterThan(0)
  expect(cleared.score).toBe(1000 + cleared.timeBonus)
  expect(sim.getResult()).toMatchObject({ outcome: 'win', score: 1000 + cleared.timeBonus + 1000, deaths: 0 })
  expect(allEvents.slice(-2).map((event) => event.type)).toEqual(['phase-cleared', 'run-ended'])
  expect(sim.getSnapshot().enemies).toEqual([])
})

it('triggers boss phase 2 at exactly 50% HP with a building collapse and pays boss win scoring', () => {
  const sim = makeBossSim({
    level: { tankStart: { x: 0, z: 10 } },
    phase: {
      objectives: [{
        type: 'defeat-boss',
        bossKind: 'boss',
        hp: 1000,
        escalateAtHpFraction: 0.5,
        onEscalate: [{ type: 'collapse-hero-building', buildingIndex: 1 }],
      }],
      spawn: { type: 'boss', bossKind: 'boss', start: { x: 0, z: 0 } },
    },
    tuning: { weapons: { cannon: { damage: 600 } } },
  })
  const allEvents: SimEvent[] = [...startPlaying(sim)]
  const hpSequence: number[] = []
  for (let tick = 0; tick < 300 && !sim.getSnapshot().ended; tick += 1) {
    allEvents.push(...sim.step({ p0: FIRE }))
    const enemy = sim.getSnapshot().enemies[0]
    if (enemy) hpSequence.push(enemy.hp)
  }
  expect(hpSequence).toContain(400)
  expect(sim.getResult()).toMatchObject({ outcome: 'win', phaseId: 'boss' })
  const collapses = allEvents.filter((event) => event.type === 'building-collapsed')
  expect(collapses).toHaveLength(1)
  expect(collapses[0]).toMatchObject({ defIndex: 1, points: 200 })
  const destructibles = sim.getSnapshot().destructibles
  expect(destructibles.find((entry) => entry.id === 'test-tower-1')).toMatchObject({ destroyed: true })
  expect(destructibles.find((entry) => entry.id === 'test-tower-2')).toMatchObject({ destroyed: false })
  const cleared = allEvents.find((event) => event.type === 'phase-cleared')
  if (cleared?.type !== 'phase-cleared') throw new Error('missing phase-cleared')
  expect(cleared).toMatchObject({ clearBonus: 0, phaseId: 'boss' })
  expect(cleared.score).toBe(3000 + 200 + cleared.timeBonus)
  expect(sim.getResult()).toMatchObject({ outcome: 'win', score: 3000 + 200 + cleared.timeBonus + 1000 })
  expect(allEvents.findIndex((event) => event.type === 'building-collapsed')).toBeLessThan(allEvents.findIndex((event) => event.type === 'phase-cleared'))
  expect(allEvents.slice(-2).map((event) => event.type)).toEqual(['phase-cleared', 'run-ended'])
})

it('ends a boss phase as Run Over with no win or boss bonus when the timer expires', () => {
  const sim = makeBossSim({
    phase: {
      timerSec: 1,
      objectives: [{ type: 'defeat-boss', bossKind: 'boss', hp: 3000 }],
      spawn: { type: 'boss', bossKind: 'boss', start: { x: 0, z: 0 } },
    },
  })
  startPlaying(sim)
  const { events } = stepUntil(sim, (ev) => ev.some((event) => event.type === 'run-ended'), NONE, 100)
  expect(events.some((event) => event.type === 'phase-cleared')).toBe(false)
  expect(events.at(-1)?.type).toBe('run-ended')
  expect(sim.getResult()).toMatchObject({ outcome: 'run-over', phaseId: 'boss', phaseIndex: 0, score: 0 })
  expect(sim.getSnapshot().enemies[0]).toMatchObject({ alive: true, hp: 3000 })
  expect(sim.getHud().stage).toBe('results')
})

it('lets AI wingmen damage the boss in a squad fixture', () => {
  const sim = makeBossSim({
    allyCount: 2,
    level: { tankStart: { x: 0, z: 10 }, allyStarts: [{ x: -3, z: 11 }, { x: 3, z: 11 }] },
    phase: {
      objectives: [{ type: 'defeat-boss', bossKind: 'mini-boss', hp: 500 }],
      spawn: { type: 'boss', bossKind: 'mini-boss', start: { x: 0, z: 0 } },
    },
  })
  startPlaying(sim)
  const events: SimEvent[] = []
  for (let tick = 0; tick < 150 && !sim.getSnapshot().ended; tick += 1) {
    events.push(...sim.step())
  }
  expect(events.some((event) => event.type === 'shot-fired' && ['p1', 'p2'].includes(event.ownerId))).toBe(true)
  const boss = sim.getSnapshot().enemies[0]
  if (boss) expect(boss.hp).toBeLessThan(500)
  else expect(sim.getResult()?.outcome).toBe('win')
})

it('walks mini-boss and boss toward the nearest tank, stopping at stand-off and staying inside the arena', () => {
  const tank: TankSnapshot = {
    participantId: 'p0',
    role: 'player',
    displayName: 'Player',
    x: 0,
    z: 20,
    heading: 0,
    hp: 100,
    maxHp: 100,
    alive: true,
    respawnTicks: 0,
    invulnTicks: 0,
    weapon: 'cannon',
    ammo: null,
    lockTargetId: null,
  }
  for (const kind of ['mini-boss', 'boss'] as const) {
    const director = new BossDirector({ id: kind, kind, hp: 5000, start: { x: 0, z: -20 }, tuning: DEFAULT_TUNING })
    const rng = new SeededRng(7)
    const events: SimEvent[] = []
    for (let tick = 0; tick < 600; tick += 1) {
      director.update({ tanks: [tank], arena: { width: 60, depth: 50 }, rng, events, damageTank: () => {} })
    }
    const snapshot = director.snapshot()
    expect(snapshot.z).toBeGreaterThan(-20 + 2)
    const distance = Math.hypot(tank.x - snapshot.x, tank.z - snapshot.z)
    expect(distance).toBeGreaterThanOrEqual(director.aimRadius + 3.5 - 0.2)
    expect(Math.abs(snapshot.x)).toBeLessThanOrEqual(30 - director.aimRadius + 1e-9)
    expect(Math.abs(snapshot.z)).toBeLessThanOrEqual(25 - director.aimRadius + 1e-9)
  }
})

it('orbits around a nearby tank at stand-off instead of standing still', () => {
  const tank: TankSnapshot = {
    participantId: 'p0',
    role: 'player',
    displayName: 'Player',
    x: 0,
    z: 0,
    heading: 0,
    hp: 100,
    maxHp: 100,
    alive: true,
    respawnTicks: 0,
    invulnTicks: 0,
    weapon: 'cannon',
    ammo: null,
    lockTargetId: null,
  }
  for (const kind of ['mini-boss', 'boss'] as const) {
    const director = new BossDirector({ id: kind, kind, hp: 5000, start: { x: 0, z: 6 }, tuning: DEFAULT_TUNING })
    const rng = new SeededRng(7)
    const events: SimEvent[] = []
    const start = director.snapshot()
    for (let tick = 0; tick < 240; tick += 1) {
      director.update({ tanks: [tank], arena: { width: 60, depth: 50 }, rng, events, damageTank: () => {} })
    }
    const end = director.snapshot()
    expect(Math.hypot(end.x - start.x, end.z - start.z)).toBeGreaterThan(1)
    const distance = Math.hypot(end.x, end.z)
    expect(distance).toBeGreaterThanOrEqual(director.aimRadius + 3.5 - 0.7)
    expect(distance).toBeLessThanOrEqual(director.aimRadius + 3.5 + 1.5)
  }
})

it('turns toward a target gradually instead of snapping direction', () => {
  const tank: TankSnapshot = {
    participantId: 'p0',
    role: 'player',
    displayName: 'Player',
    x: 0,
    z: 10,
    heading: 0,
    hp: 100,
    maxHp: 100,
    alive: true,
    respawnTicks: 0,
    invulnTicks: 0,
    weapon: 'cannon',
    ammo: null,
    lockTargetId: null,
  }
  for (const kind of ['mini-boss', 'boss'] as const) {
    const director = new BossDirector({ id: kind, kind, hp: 5000, start: { x: 0, z: 0 }, tuning: DEFAULT_TUNING })
    const rng = new SeededRng(7)
    const events: SimEvent[] = []
    const turnRate = kind === 'boss' ? DEFAULT_TUNING.boss.turnRateRad : DEFAULT_TUNING.miniBoss.turnRateRad
    const maxTurn = turnRate / 60
    let previous = director.snapshot().heading
    let maxDelta = 0
    for (let tick = 0; tick < 150; tick += 1) {
      director.update({ tanks: [tank], arena: { width: 60, depth: 50 }, rng, events, damageTank: () => {} })
      const current = director.snapshot().heading
      const delta = Math.abs(Math.atan2(Math.sin(current - previous), Math.cos(current - previous)))
      maxDelta = Math.max(maxDelta, delta)
      previous = current
    }
    const final = director.snapshot()
    const desired = Math.atan2(tank.x - final.x, -(tank.z - final.z))
    const remaining = Math.abs(Math.atan2(Math.sin(desired - final.heading), Math.cos(desired - final.heading)))
    expect(maxDelta).toBeGreaterThan(0)
    expect(maxDelta).toBeLessThanOrEqual(maxTurn + 1e-6)
    expect(remaining).toBeLessThan(0.1)
  }
})

it('holds its current target briefly and ignores small distance advantages before switching', () => {
  const tank = (participantId: string, x: number, z: number): TankSnapshot => ({
    participantId,
    role: participantId === 'p0' ? 'player' : 'ally',
    displayName: participantId,
    x,
    z,
    heading: 0,
    hp: 100,
    maxHp: 100,
    alive: true,
    respawnTicks: 0,
    invulnTicks: 0,
    weapon: 'cannon',
    ammo: null,
    lockTargetId: null,
  })
  const director = new BossDirector({ id: 'boss', kind: 'boss', hp: 5000, start: { x: 0, z: 0 }, tuning: DEFAULT_TUNING })
  const rng = new SeededRng(9)
  const events: SimEvent[] = []
  const first = tank('p0', 4, 0)
  const second = tank('p1', -5, 0)
  director.update({ tanks: [first, second], arena: { width: 60, depth: 50 }, rng, events, damageTank: () => {} })
  expect(director.currentTargetId).toBe('p0')

  const closer = tank('p1', -3, 0)
  for (let tick = 0; tick < 60; tick += 1) {
    director.update({ tanks: [first, closer], arena: { width: 60, depth: 50 }, rng, events, damageTank: () => {} })
  }
  expect(director.currentTargetId).toBe('p0')

  const muchCloser = tank('p1', -1, 0)
  for (let tick = 0; tick < 45; tick += 1) {
    director.update({ tanks: [first, muchCloser], arena: { width: 60, depth: 50 }, rng, events, damageTank: () => {} })
  }
  expect(director.currentTargetId).toBe('p1')
})

it('keeps its target if another tank becomes only slightly closer after the hold window', () => {
  const tank = (participantId: string, x: number, z: number): TankSnapshot => ({
    participantId,
    role: participantId === 'p0' ? 'player' : 'ally',
    displayName: participantId,
    x,
    z,
    heading: 0,
    hp: 100,
    maxHp: 100,
    alive: true,
    respawnTicks: 0,
    invulnTicks: 0,
    weapon: 'cannon',
    ammo: null,
    lockTargetId: null,
  })
  const director = new BossDirector({ id: 'boss', kind: 'boss', hp: 5000, start: { x: 0, z: 0 }, tuning: DEFAULT_TUNING })
  const rng = new SeededRng(10)
  const events: SimEvent[] = []
  const current = tank('p0', 6, 0)
  const slightlyCloser = tank('p1', 0, 20)
  director.update({ tanks: [current, slightlyCloser], arena: { width: 60, depth: 50 }, rng, events, damageTank: () => {} })
  expect(director.currentTargetId).toBe('p0')
  slightlyCloser.x = 4
  slightlyCloser.z = 4
  for (let tick = 0; tick < 120; tick += 1) {
    director.update({ tanks: [current, slightlyCloser], arena: { width: 60, depth: 50 }, rng, events, damageTank: () => {} })
  }
  expect(director.currentTargetId).toBe('p0')
  expect(director.snapshot().heading).toBeDefined()
})

it('keeps the boss outside active building footprints', () => {
  const tank: TankSnapshot = {
    participantId: 'p0',
    role: 'player',
    displayName: 'Player',
    x: 0,
    z: 8,
    heading: 0,
    hp: 100,
    maxHp: 100,
    alive: true,
    respawnTicks: 0,
    invulnTicks: 0,
    weapon: 'cannon',
    ammo: null,
    lockTargetId: null,
  }
  const building = { x: 0, z: 0, halfWidth: 4, halfDepth: 2 }
  for (const kind of ['mini-boss', 'boss'] as const) {
    const director = new BossDirector({ id: kind, kind, hp: 5000, start: { x: 0, z: -8 }, tuning: DEFAULT_TUNING })
    const rng = new SeededRng(13)
    const events: SimEvent[] = []
    for (let tick = 0; tick < 360; tick += 1) {
      director.update({
        tanks: [tank],
        arena: { width: 60, depth: 50 },
        rng,
        events,
        damageTank: () => {},
        rectBlockers: [building],
      })
      const insideX = Math.abs(director.x - building.x) < building.halfWidth + 1.5 - 1e-4
      const insideZ = Math.abs(director.z - building.z) < building.halfDepth + 1.5 - 1e-4
      expect(insideX && insideZ, `${kind} entered building at tick ${tick}`).toBe(false)
    }
  }
})

it('shortens boss attack intervals and adds a debris circle in phase 2', () => {
  const tuning = {
    ...DEFAULT_TUNING,
    boss: {
      ...DEFAULT_TUNING.boss,
      attackIntervalTicks: 100,
      phase2IntervalMultiplier: 0.5,
      phase2ExtraCircles: 1,
      slam: { ...DEFAULT_TUNING.boss.slam, windupTicks: 45 },
      barrage: { ...DEFAULT_TUNING.boss.barrage, windupTicks: 45, circles: 2 },
      sweep: { ...DEFAULT_TUNING.boss.sweep, windupTicks: 45 },
    },
  }
  const tank: TankSnapshot = {
    participantId: 'p0',
    role: 'player',
    displayName: 'Player',
    x: 0,
    z: 10,
    heading: 0,
    hp: 100,
    maxHp: 100,
    alive: true,
    respawnTicks: 0,
    invulnTicks: 0,
    weapon: 'cannon',
    ammo: null,
    lockTargetId: null,
  }

  function observe(phaseTwo: boolean) {
    const director = new BossDirector({ id: 'boss', kind: 'boss', hp: 1000, start: { x: 0, z: 0 }, tuning })
    if (phaseTwo) director.enterPhaseTwo()
    const rng = new SeededRng(5)
    const events: SimEvent[] = []
    let ticks = 0
    let lastHazardCount = 0
    let firstAttackResolvedAt = -1
    let barrageHazards = 0
    const startTicks: number[] = []
    for (let tick = 1; tick <= 400; tick += 1) {
      const before = director.hazardSnapshots.length
      director.update({ tanks: [tank], arena: { width: 60, depth: 50 }, rng, events, damageTank: () => {} })
      const after = director.hazardSnapshots.length
      if (before === 0 && after > 0) startTicks.push(tick)
      if (after > 0 && director.currentAttack === 'barrage') barrageHazards = after
      if (before > 0 && after === 0) {
        lastHazardCount += 1
        if (lastHazardCount === 1) firstAttackResolvedAt = tick
      }
      ticks = tick
      if (lastHazardCount >= 2) break
    }
    expect(ticks).toBeLessThanOrEqual(400)
    expect(firstAttackResolvedAt).toBeGreaterThan(0)
    expect(startTicks.length).toBeGreaterThanOrEqual(2)
    if (barrageHazards === 0) {
      // The second attack is barrage with two circles before phase 2.
      barrageHazards = 0
    }
    return { startTicks, barrageHazards, events }
  }

  const normal = observe(false)
  const phaseTwo = observe(true)
  // Second attack starts 100 ticks after the first resolves normally, 50 ticks in phase 2.
  const normalGap = normal.startTicks[1]! - normal.startTicks[0]!
  const phaseTwoGap = phaseTwo.startTicks[1]! - phaseTwo.startTicks[0]!
  expect(phaseTwoGap).toBeLessThan(normalGap)
  expect(normal.barrageHazards).toBeGreaterThanOrEqual(2)
  expect(phaseTwo.barrageHazards).toBe(normal.barrageHazards + 1)
})

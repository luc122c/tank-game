import { expect, it } from 'vitest'
import { GameSim } from '~/game/state'
import { PVE_MODE } from '~/game/modes/pve'
import type { InputCommand, LevelDefinition, PhaseDefinition, SimSnapshot } from '~/game/types'
import { makeTestLevel, makeTestParticipants } from '../helpers/testLevel'

const NONE: InputCommand = { forward: false, reverse: false, left: false, right: false, fire: false, pause: false }

function fullRunLevel(opts: { miniBossHp?: number; miniBossTimerSec?: number } = {}): LevelDefinition {
  const base = makeTestLevel()
  const swarm: PhaseDefinition = {
    ...base.phases[0],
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
  }
  const miniBoss: PhaseDefinition = {
    ...base.phases[1],
    intro: { text: 'Mini-boss', durationTicks: 1 },
    timerSec: opts.miniBossTimerSec ?? 30,
    objectives: [{ type: 'defeat-boss', bossKind: 'mini-boss', hp: opts.miniBossHp ?? 100 }],
    spawn: { type: 'boss', bossKind: 'mini-boss', start: { x: 0, z: -6 } },
    onClear: [{ type: 'collapse-hero-building', buildingIndex: 0 }],
  }
  const boss: PhaseDefinition = {
    ...base.phases[2],
    intro: { text: 'Boss', durationTicks: 1 },
    timerSec: 30,
    objectives: [{
      type: 'defeat-boss',
      bossKind: 'boss',
      hp: 120,
      escalateAtHpFraction: 0.5,
      onEscalate: [{ type: 'collapse-hero-building', buildingIndex: 1 }],
    }],
    spawn: { type: 'boss', bossKind: 'boss', start: { x: 0, z: -6 } },
    onClear: [],
  }
  return makeTestLevel({
    allyStarts: [],
    tankStart: { x: 0, z: 10 },
    phases: [swarm, miniBoss, boss],
  })
}

function autoCommand(snapshot: SimSnapshot): InputCommand {
  const command: InputCommand = { ...NONE }
  const tank = snapshot.tanks[0]
  if (!tank?.alive) return command
  const enemies = snapshot.enemies.filter((enemy) => enemy.alive)
  if (enemies.length === 0) return command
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
  return command
}

function runFull(level: LevelDefinition, seed: number) {
  const sim = new GameSim({
    level,
    mode: PVE_MODE,
    participants: makeTestParticipants(0),
    seed,
  })
  const events: string[] = []
  const snapshots: string[] = []
  for (let tick = 0; tick < 2500 && !sim.getSnapshot().ended; tick += 1) {
    const command = autoCommand(sim.getSnapshot())
    events.push(JSON.stringify(sim.step({ p0: command })))
    snapshots.push(JSON.stringify(sim.getSnapshot()))
  }
  return { sim, events, snapshots, parsed: events.flatMap((entry) => JSON.parse(entry) as { type: string; [key: string]: unknown }[]) }
}

it('completes a full three-phase fixture run with exact scoring and no 250 bonus on the boss phase', () => {
  const { sim, parsed } = runFull(fullRunLevel(), 77)
  expect(sim.getSnapshot().ended).toBe(true)
  const result = sim.getResult()
  expect(result).toMatchObject({ outcome: 'win', phaseId: 'boss', phaseIndex: 2 })

  const cleared = parsed.filter((event) => event.type === 'phase-cleared')
  expect(cleared).toHaveLength(3)
  expect(cleared.map((event) => event.clearBonus)).toEqual([250, 250, 0])
  expect(cleared.map((event) => event.phaseId)).toEqual(['swarm', 'mini-boss', 'boss'])
  const timeBonus = cleared.reduce((sum, event) => sum + (event.timeBonus as number), 0)
  expect(timeBonus).toBeGreaterThan(0)

  const collapses = parsed.filter((event) => event.type === 'building-collapsed')
  expect(collapses.map((event) => event.defIndex)).toEqual([0, 1])
  expect(sim.getSnapshot().destructibles.find((entry) => entry.id === 'test-tower-2')).toMatchObject({ destroyed: false })

  // 2 skitters (20) + mini-boss (1000) + boss (3000) + clears (500) + 2 hero collapses (400) + win (1000) + time.
  expect(result?.score).toBe(20 + 1000 + 3000 + 500 + 400 + 1000 + timeBonus)

  const types = parsed.map((event) => event.type)
  expect(types.slice(-2)).toEqual(['phase-cleared', 'run-ended'])
  const bossClearIndex = parsed.findIndex((event) => event.type === 'phase-cleared' && event.phaseId === 'boss')
  expect(parsed.slice(bossClearIndex + 1).some((event) => event.type === 'phase-intro')).toBe(false)
  expect(parsed.some((event) => event.type === 'phase-intro' && event.phaseId === 'mini-boss')).toBe(true)
  expect(parsed.some((event) => event.type === 'phase-intro' && event.phaseId === 'boss')).toBe(true)
  expect(parsed.some((event) => event.type === 'enemy-killed')).toBe(true)
  expect(parsed.some((event) => event.type === 'boss-staggered')).toBe(false)
})

it('ends the run as Run Over in the mini-boss phase when its timer expires', () => {
  const { sim, parsed } = runFull(fullRunLevel({ miniBossHp: 5000, miniBossTimerSec: 1 }), 77)
  expect(sim.getSnapshot().ended).toBe(true)
  expect(sim.getResult()).toMatchObject({ outcome: 'run-over', phaseId: 'mini-boss', phaseIndex: 1 })
  const cleared = parsed.filter((event) => event.type === 'phase-cleared')
  expect(cleared).toHaveLength(1)
  expect(cleared[0]).toMatchObject({ phaseId: 'swarm', clearBonus: 250 })
  expect(parsed.some((event) => event.type === 'building-collapsed')).toBe(false)
  expect(sim.getResult()?.score).toBe(cleared[0]!.score)
  expect(parsed.some((event) => event.type === 'run-ended')).toBe(true)
})

it('is deterministic across a full run with bosses and destructibles for the same seed and commands', () => {
  const a = runFull(fullRunLevel(), 2468)
  const b = runFull(fullRunLevel(), 2468)
  expect(a.events).toEqual(b.events)
  expect(a.snapshots).toEqual(b.snapshots)
  expect(a.sim.getResult()).toEqual(b.sim.getResult())
})

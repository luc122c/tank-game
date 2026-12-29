import { expect, it } from 'vitest'
import { GameSim } from '~/game/state'
import { PVE_MODE } from '~/game/modes/pve'
import type { InputCommand, PhaseDefinition } from '~/game/types'
import { makeTestLevel, makeTestParticipants } from '../helpers/testLevel'

function scriptedLevel() {
  const base = makeTestLevel().phases[0]
  const swarm: PhaseDefinition = {
    ...base,
    intro: { text: 'Swarm', durationTicks: 1 },
    timerSec: 30,
    objectives: [{ type: 'destroy-quota', enemyKinds: ['skitter'], count: 5 }],
    spawn: {
      type: 'swarm',
      quotaByKind: { skitter: 5, perch: 0 },
      volatileChance: 0.5,
      activeCap: { high: 5, low: 5 },
      spawnIntervalTicks: 1,
    },
  }
  return makeTestLevel({ allyStarts: [], phases: [swarm] })
}

function scriptFor(tick: number): InputCommand {
  return {
    forward: tick % 7 < 3,
    reverse: false,
    left: tick % 11 < 2,
    right: tick % 13 < 2,
    fire: tick % 4 === 0,
    pause: false,
  }
}

function runScript(seed: number) {
  const sim = new GameSim({
    level: scriptedLevel(),
    mode: PVE_MODE,
    participants: makeTestParticipants(0),
    seed,
  })
  const snapshots: string[] = []
  const events: string[] = []
  for (let tick = 0; tick < 320; tick += 1) {
    events.push(JSON.stringify(sim.step({ p0: scriptFor(tick) })))
    snapshots.push(JSON.stringify(sim.getSnapshot()))
  }
  return { events, snapshots, final: snapshots.at(-1)!, sim }
}

it('produces byte-identical snapshots and events for the same seed and command script', () => {
  const a = runScript(1234)
  const b = runScript(1234)
  expect(a.events).toEqual(b.events)
  expect(a.snapshots).toEqual(b.snapshots)
  expect(a.final).toBe(b.final)
})

it('changes the swarm spawn/volatile sequence when the seed changes', () => {
  const a = runScript(1234)
  const b = runScript(5678)
  expect(a.final).not.toBe(b.final)
})

it('produces identical snapshots and events for a four-tank squad with only p0 commands', () => {
  const runSquad = () => {
    const base = makeTestLevel().phases[0]
    const swarm: PhaseDefinition = {
      ...base,
      intro: { text: 'Swarm', durationTicks: 1 },
      timerSec: 30,
      objectives: [{ type: 'destroy-quota', enemyKinds: ['skitter'], count: 5 }],
      spawn: {
        type: 'swarm',
        quotaByKind: { skitter: 5, perch: 0 },
        volatileChance: 0.5,
        activeCap: { high: 5, low: 5 },
        spawnIntervalTicks: 1,
      },
    }
    const level = makeTestLevel({ phases: [swarm, ...makeTestLevel().phases.slice(1)] })
    const sim = new GameSim({
      level,
      mode: PVE_MODE,
      participants: makeTestParticipants(3),
      seed: 2468,
    })
    const snapshots: string[] = []
    const events: string[] = []
    for (let tick = 0; tick < 320; tick += 1) {
      events.push(JSON.stringify(sim.step({ p0: scriptFor(tick) })))
      snapshots.push(JSON.stringify(sim.getSnapshot()))
    }
    return { events, snapshots }
  }
  const a = runSquad()
  const b = runSquad()
  expect(a.events).toEqual(b.events)
  expect(a.snapshots).toEqual(b.snapshots)
  expect(a.snapshots.at(-1)).toContain('"participantId":"p3"')
})

it('keeps simulation files free of Math.random', async () => {
  const { readFileSync, readdirSync, statSync } = await import('node:fs')
  const { join, relative } = await import('node:path')
  const root = join(process.cwd(), 'app/game')
  const walk = (dir: string): string[] => readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry)
    return statSync(path).isDirectory() ? walk(path) : path.endsWith('.ts') ? [path] : []
  })
  for (const file of walk(root)) {
    const rel = relative(root, file).replaceAll('\\', '/')
    if (rel.startsWith('render/') || ['engine.ts', 'input.ts', 'loop.ts', 'audio.ts'].includes(rel)) continue
    expect(readFileSync(file, 'utf8'), rel).not.toContain('Math.random(')
  }
})

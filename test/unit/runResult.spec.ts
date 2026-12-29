import { expect, it } from 'vitest'
import { buildRunResult } from '~/utils/runResult'
import type { RunSummary } from '~/game/types'
import type { PlayerProfile } from '~/types/persistence'

const summary: RunSummary = {
  outcome: 'win',
  score: 4321,
  phaseId: 'boss',
  phaseIndex: 2,
  kills: 100,
  durationTicks: 60 * 125,
  deaths: 1,
  allyDeaths: 2,
}

const profile: PlayerProfile = {
  schemaVersion: 1,
  name: { kind: 'preset', nameId: 'gunner' },
  avatar: { kind: 'preset', presetId: 'gear' },
}

it('maps a run summary and profile to a local RunResult', () => {
  const result = buildRunResult(summary, profile, {
    levelId: 'city',
    mode: 'pve',
    now: new Date('2026-12-29T12:00:00.000Z'),
    id: 'run-fixed',
  })
  expect(result).toEqual({
    id: 'run-fixed',
    levelId: 'city',
    mode: 'pve',
    rulesVersion: '1',
    outcome: 'win',
    score: 4321,
    phaseReached: 'boss',
    kills: 100,
    durationMs: 125_000,
    deaths: 1,
    allyDeaths: 2,
    createdAt: '2026-12-29T12:00:00.000Z',
    alias: 'Gunner',
    avatar: { kind: 'preset', presetId: 'gear' },
  })
})

it('defaults allyDeaths, definition ids, avatar presets and generated ids safely', () => {
  const olderSummary: RunSummary = { ...summary, allyDeaths: undefined, durationTicks: 90 }
  const noAllyDeaths = buildRunResult(olderSummary, profile, { now: new Date('2026-12-29T12:00:00.000Z'), id: 'x' })
  expect(noAllyDeaths.allyDeaths).toBe(0)
  expect(noAllyDeaths.durationMs).toBe(1500)

  const defaults = buildRunResult(summary, profile, { now: new Date('2026-12-29T12:00:00.000Z'), id: 'y' })
  expect(defaults.levelId).toBe('city')
  expect(defaults.mode).toBe('pve')
  expect(defaults.rulesVersion).toBe('1')

  const futureProfile: PlayerProfile = {
    schemaVersion: 1,
    name: { kind: 'custom', text: '  Nova  ' },
    avatar: { kind: 'photo', imageId: 'camera-1' },
  }
  const future = buildRunResult(summary, futureProfile, { now: new Date('2026-12-29T12:00:00.000Z'), id: 'z' })
  expect(future.alias).toBe('Nova')
  expect(future.avatar).toEqual({ kind: 'preset', presetId: 'bolt' })

  const generated = buildRunResult(summary, profile)
  expect(generated.id.length).toBeGreaterThan(0)
  expect(generated.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/)
})

import { expect, it } from 'vitest'
import { isForcedWebGL, resolveQuality, summaryToRunResult } from '~/composables/useGameSession'
import type { RunSummary } from '~/game/types'
import type { PlayerProfile } from '~/types/persistence'

const summary: RunSummary = {
  outcome: 'run-over',
  score: 1234,
  phaseId: 'mini-boss',
  phaseIndex: 1,
  kills: 42,
  durationTicks: 60 * 95,
  deaths: 2,
  allyDeaths: 1,
}

const profile: PlayerProfile = {
  schemaVersion: 1,
  name: { kind: 'preset', nameId: 'ace' },
  avatar: { kind: 'preset', presetId: 'star' },
}

it('maps session summaries to RunResults through the Task 5 mapper', () => {
  const result = summaryToRunResult(summary, profile, 'city', 'pve', undefined, new Date('2026-12-29T00:00:00.000Z'), 'run-1')
  expect(result).toMatchObject({
    id: 'run-1',
    levelId: 'city',
    mode: 'pve',
    rulesVersion: '1',
    outcome: 'run-over',
    score: 1234,
    phaseReached: 'mini-boss',
    kills: 42,
    durationMs: 95_000,
    deaths: 2,
    allyDeaths: 1,
    createdAt: '2026-12-29T00:00:00.000Z',
    alias: 'Ace',
    avatar: { kind: 'preset', presetId: 'star' },
  })
  const overridden = summaryToRunResult(summary, profile, 'city', 'pve', '2', new Date('2026-12-29T00:00:00.000Z'), 'run-2')
  expect(overridden.rulesVersion).toBe('2')
  expect(summaryToRunResult(summary, profile).levelId).toBe('city')
  expect(summaryToRunResult(summary, profile).mode).toBe('pve')
})

it('resolves quality from auto/high/low and pointer coarseness', () => {
  expect(resolveQuality('auto', true)).toBe('low')
  expect(resolveQuality('auto', false)).toBe('high')
  expect(resolveQuality('high', true)).toBe('high')
  expect(resolveQuality('low', false)).toBe('low')
})

it('detects the QA forced-WebGL renderer query flag only for renderer=webgl', () => {
  expect(isForcedWebGL({ renderer: 'webgl' })).toBe(true)
  expect(isForcedWebGL({ renderer: 'webgpu' })).toBe(false)
  expect(isForcedWebGL({ renderer: ['webgl'] })).toBe(false)
  expect(isForcedWebGL({})).toBe(false)
})

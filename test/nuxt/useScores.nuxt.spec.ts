import { beforeEach, expect, it } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { useScores } from '~/composables/useScores'
import type { RunResult } from '~/game/storage/scoreBook'

function makeRun(overrides: Partial<RunResult> = {}): RunResult {
  return {
    id: 'lose',
    levelId: 'city',
    mode: 'pve',
    rulesVersion: '1',
    outcome: 'run-over',
    score: 100,
    phaseReached: 'swarm',
    kills: 10,
    durationMs: 60_000,
    deaths: 1,
    allyDeaths: 0,
    createdAt: '2026-12-29T00:00:00.000Z',
    alias: 'Captain',
    avatar: { kind: 'preset', presetId: 'bolt' },
    ...overrides,
  }
}

const Harness = defineComponent({
  setup(_, { expose }) {
    const scores = useScores()
    expose({ scores })
    return () => h('div', {
      'data-count': scores.top('city').value.length,
      'data-best': scores.best('city').value?.score ?? '',
    }, scores.top('city').value.map(run => run.id).join(','))
  },
})

beforeEach(() => {
  localStorage.clear()
})

it('saves runs, updates top/best, persists across remount and resets', async () => {
  const wrapper = await mountSuspended(Harness)
  const scores = (wrapper.vm as unknown as { scores: ReturnType<typeof useScores> }).scores
  expect(wrapper.attributes('data-count')).toBe('0')
  expect(wrapper.attributes('data-best')).toBe('')

  const losing = await scores.save(makeRun({ id: 'lose', score: 100 }))
  await nextTick()
  expect(losing).toEqual({ personalBest: true, rank: 1 })
  expect(wrapper.attributes('data-count')).toBe('1')
  expect(wrapper.attributes('data-best')).toBe('100')

  const winning = await scores.save(makeRun({ id: 'win', outcome: 'win', score: 2500, phaseReached: 'boss' }))
  await nextTick()
  expect(winning).toEqual({ personalBest: true, rank: 1 })
  expect(wrapper.attributes('data-count')).toBe('2')
  expect(wrapper.attributes('data-best')).toBe('2500')
  expect(wrapper.text()).toBe('win,lose')

  const stored = JSON.parse(localStorage.getItem('tank-game:v1:scores') ?? 'null')
  expect(stored.schemaVersion).toBe(1)
  expect(stored.results.map((run: RunResult) => run.id)).toEqual(['win', 'lose'])

  wrapper.unmount()
  const remounted = await mountSuspended(Harness)
  expect(remounted.attributes('data-count')).toBe('2')
  expect(remounted.attributes('data-best')).toBe('2500')
  expect(remounted.text()).toBe('win,lose')

  const remountedScores = (remounted.vm as unknown as { scores: ReturnType<typeof useScores> }).scores
  remountedScores.reset()
  await nextTick()
  expect(remountedScores.top('city').value).toEqual([])
  expect(remountedScores.best('city').value).toBeNull()
  expect(JSON.parse(localStorage.getItem('tank-game:v1:scores') ?? 'null').results).toEqual([])
})

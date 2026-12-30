import { expect, it, vi } from 'vitest'
import { createAnalytics, useAnalytics } from '~/utils/analytics'

it('does nothing when disabled or without a tracker', () => {
  const tracker = { track: vi.fn() }
  createAnalytics({ enabled: false, tracker }).track('run_started', { quality: 'high' })
  createAnalytics({ enabled: true, tracker: null }).track('run_started', { quality: 'high' })
  expect(tracker.track).not.toHaveBeenCalled()
})

it('forwards only allowlisted props for an event and strips personal/unknown fields', () => {
  const tracker = { track: vi.fn() }
  const analytics = createAnalytics({ enabled: true, tracker })
  analytics.track('run_started', { quality: 'high' })
  expect(tracker.track).toHaveBeenLastCalledWith('run_started', { quality: 'high' })

  analytics.track('run_started', { quality: 'ultra' as never, alias: 'Captain', avatar: 'gear', score: 999, email: 'a@b.c' } as never)
  expect(tracker.track).toHaveBeenLastCalledWith('run_started')

  analytics.track('phase_reached', { phaseId: 'boss', phaseIndex: 2, quality: 'low', alias: 'x' } as never)
  expect(tracker.track).toHaveBeenLastCalledWith('phase_reached', { phaseId: 'boss', phaseIndex: 2, quality: 'low' })

  analytics.track('run_ended', { outcome: 'win', phaseId: 'boss', score: 1234, quality: 'high' } as never)
  expect(tracker.track).toHaveBeenLastCalledWith('run_ended', { outcome: 'win', phaseId: 'boss', quality: 'high' })

  analytics.track('game_load_failed', { quality: 'low', error: 'boom', alias: 'Captain' } as never)
  expect(tracker.track).toHaveBeenLastCalledWith('game_load_failed', { quality: 'low' })
})

it('ignores unknown event names, caps strings and never lets tracker errors escape', () => {
  const tracker = { track: vi.fn() }
  const analytics = createAnalytics({ enabled: true, tracker })
  ;(analytics as unknown as { track: (event: string, props?: unknown) => void }).track('not_allowed', { quality: 'high' })
  expect(tracker.track).not.toHaveBeenCalled()

  analytics.track('phase_reached', { phaseId: 'p'.repeat(200) })
  expect(tracker.track).toHaveBeenLastCalledWith('phase_reached', { phaseId: 'p'.repeat(64) })

  tracker.track.mockImplementation(() => {
    throw new Error('tracker offline')
  })
  expect(() => analytics.track('run_started', { quality: 'low' })).not.toThrow()
})

it('useAnalytics is a safe no-op with the default empty runtime config', () => {
  const analytics = useAnalytics()
  expect(() => analytics.track('run_started', { quality: 'high' })).not.toThrow()
  expect(() => analytics.track('how_to_play_opened')).not.toThrow()
})

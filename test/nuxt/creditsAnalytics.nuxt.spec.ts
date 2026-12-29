import { beforeEach, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import Credits from '~/pages/credits.vue'

const telemetry = vi.hoisted(() => ({
  trackCalls: [] as [string, unknown][],
}))

vi.mock('~/utils/analytics', () => ({
  useAnalytics: () => ({
    track: (event: string, props?: unknown) => {
      telemetry.trackCalls.push([event, props])
    },
  }),
}))

beforeEach(() => {
  telemetry.trackCalls.length = 0
})

it('tracks credits_viewed once when the credits page mounts', async () => {
  await mountSuspended(Credits)
  await nextTick()
  expect(telemetry.trackCalls.filter(([event]) => event === 'credits_viewed')).toHaveLength(1)
  expect(telemetry.trackCalls).toEqual([['credits_viewed', undefined]])
})

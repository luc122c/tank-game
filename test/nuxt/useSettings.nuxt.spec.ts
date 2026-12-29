import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useSettings } from '~/composables/useSettings'
import { DEFAULT_SETTINGS } from '~/utils/settings'

const originalMatchMedia = window.matchMedia

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: originalMatchMedia,
  })
})

it('uses system reduced motion only when no saved settings exist', () => {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: query.includes('prefers-reduced-motion: reduce'),
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  })
  expect(useSettings().settings.value.reducedMotion).toBe(true)

  localStorage.setItem('tank-game:v1:settings', JSON.stringify({ ...DEFAULT_SETTINGS, reducedMotion: false }))
  expect(useSettings().settings.value.reducedMotion).toBe(false)
})

it('keeps the default off when matchMedia is unavailable', () => {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: undefined,
  })
  expect(useSettings().settings.value.reducedMotion).toBe(false)
  vi.unstubAllGlobals()
})

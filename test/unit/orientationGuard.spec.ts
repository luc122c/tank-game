import { expect, it } from 'vitest'
import { needsLandscapePrompt } from '~/composables/useOrientationGuard'

it('only asks for landscape rotation on coarse-pointer portrait devices', () => {
  expect(needsLandscapePrompt(true, true)).toBe(true)
  expect(needsLandscapePrompt(true, false)).toBe(false)
  expect(needsLandscapePrompt(false, true)).toBe(false)
  expect(needsLandscapePrompt(false, false)).toBe(false)
})

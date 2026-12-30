import { expect, it } from 'vitest'
import { clamp } from '~/game/math'

it('clamps values and handles reversed bounds', () => {
  expect(clamp(12, 0, 10)).toBe(10)
  expect(clamp(-3, 0, 10)).toBe(0)
  expect(clamp(7, 0, 10)).toBe(7)
  expect(clamp(7, 10, 0)).toBe(5)
})

import { expect, it } from 'vitest'
import { chaseCameraTarget } from '~/game/render/camera'

it('places the camera behind (+Z at heading 0), above, and looks ahead (-Z)', () => {
  const target = chaseCameraTarget({ x: 2, z: 5, heading: 0 }, 16 / 9)
  expect(target.position.x).toBeCloseTo(2, 6)
  expect(target.position.z).toBeGreaterThan(5)
  expect(target.position.y).toBeGreaterThan(3)
  expect(target.lookAt.x).toBeCloseTo(2, 6)
  expect(target.lookAt.z).toBeLessThan(5)
  expect(target.lookAt.y).toBeLessThan(target.position.y)
  expect(target.fovDeg).toBe(60)
})

it('rotates camera and look target with the tank heading', () => {
  const right = chaseCameraTarget({ x: 0, z: 0, heading: Math.PI / 2 }, 16 / 9)
  expect(right.position.x).toBeLessThan(0)
  expect(right.position.z).toBeCloseTo(0, 6)
  expect(right.lookAt.x).toBeGreaterThan(0)
  expect(right.lookAt.z).toBeCloseTo(0, 6)

  const back = chaseCameraTarget({ x: 0, z: 0, heading: Math.PI }, 16 / 9)
  expect(back.position.x).toBeCloseTo(0, 6)
  expect(back.position.z).toBeLessThan(0)
  expect(back.lookAt.x).toBeCloseTo(0, 6)
  expect(back.lookAt.z).toBeGreaterThan(0)
})

it('handles landscape aspects ~16:9 and ~20:9, clamps portrait to landscape framing and keeps values finite', () => {
  const wide = chaseCameraTarget({ x: 0, z: 0, heading: 0 }, 16 / 9)
  const ultra = chaseCameraTarget({ x: 0, z: 0, heading: 0 }, 20 / 9)
  expect(ultra.position.z).toBeGreaterThan(wide.position.z)
  expect(ultra.position.y).toBeGreaterThan(wide.position.y)
  expect(ultra.lookAt).toEqual(wide.lookAt)

  const portrait = chaseCameraTarget({ x: 0, z: 0, heading: 0 }, 0.5)
  expect(portrait.position.z).toBeGreaterThan(0)
  expect(portrait).toEqual(wide)
  const capped = chaseCameraTarget({ x: 0, z: 0, heading: 0 }, 3)
  expect(capped.position.z).toBeLessThanOrEqual(chaseCameraTarget({ x: 0, z: 0, heading: 0 }, 21 / 9).position.z + 1e-9)

  for (const value of [wide, ultra, portrait, chaseCameraTarget({ x: 0, z: 0, heading: 1.2 }, Number.NaN)]) {
    for (const coordinate of [value.position.x, value.position.y, value.position.z, value.lookAt.x, value.lookAt.y, value.lookAt.z]) {
      expect(Number.isFinite(coordinate)).toBe(true)
    }
  }
})

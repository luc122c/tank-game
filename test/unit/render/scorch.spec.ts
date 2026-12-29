import { expect, it } from 'vitest'
import { DataTexture } from 'three/webgpu'
import { createScorchTexture } from '~/game/render/scorch'

function alphaAt(texture: DataTexture, x: number, y: number): number {
  const size = texture.image.width as number
  const data = texture.image.data as Uint8Array
  return data[(y * size + x) * 4 + 3]!
}

it('builds a small original soft-edged soot texture with transparent corners', () => {
  const texture = createScorchTexture(128)
  expect(texture).toBeInstanceOf(DataTexture)
  expect(texture.name).toBe('scorch-texture')
  expect(texture.image.width).toBe(128)
  expect(texture.image.height).toBe(128)
  const data = texture.image.data as Uint8Array
  expect(data).toHaveLength(128 * 128 * 4)

  expect(alphaAt(texture, 64, 64)).toBeGreaterThan(170)
  expect(alphaAt(texture, 0, 0)).toBe(0)
  expect(alphaAt(texture, 127, 0)).toBe(0)
  expect(alphaAt(texture, 0, 127)).toBe(0)
  expect(alphaAt(texture, 127, 127)).toBe(0)

  // The silhouette should be irregular, not a perfect ring/circle.
  const samples: number[] = []
  for (let step = 0; step < 16; step += 1) {
    const angle = (step / 16) * Math.PI * 2
    const x = Math.max(0, Math.min(127, Math.round(64 + Math.cos(angle) * 50)))
    const y = Math.max(0, Math.min(127, Math.round(64 + Math.sin(angle) * 50)))
    samples.push(alphaAt(texture, x, y))
  }
  expect(new Set(samples).size).toBeGreaterThan(4)
})

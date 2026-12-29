import {
  ClampToEdgeWrapping,
  DataTexture,
  LinearFilter,
  RGBAFormat,
  UnsignedByteType,
} from 'three/webgpu'

// Original code-generated scorch mark texture (CC BY 4.0, covered by original-assets).
// Kept procedural so it needs no external image asset or licence entry.

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value))
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = clamp01((value - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}

function hash(x: number, y: number): number {
  const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123
  return value - Math.floor(value)
}

function valueNoise(x: number, y: number): number {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = x - ix
  const fy = y - iy
  const ux = fx * fx * (3 - 2 * fx)
  const uy = fy * fy * (3 - 2 * fy)
  const a = hash(ix, iy)
  const b = hash(ix + 1, iy)
  const c = hash(ix, iy + 1)
  const d = hash(ix + 1, iy + 1)
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy
}

function fbm(x: number, y: number): number {
  let total = 0
  let amplitude = 0.5
  let frequency = 1
  for (let octave = 0; octave < 4; octave += 1) {
    total += valueNoise(x * frequency, y * frequency) * amplitude
    frequency *= 2.03
    amplitude *= 0.5
  }
  return total / 0.9375
}

export function createScorchTexture(size = 128): DataTexture {
  const safeSize = Math.max(16, Math.floor(size))
  const data = new Uint8Array(safeSize * safeSize * 4)
  const core = [16, 13, 12] as const
  const ash = [54, 43, 36] as const

  for (let y = 0; y < safeSize; y += 1) {
    for (let x = 0; x < safeSize; x += 1) {
      const u = ((x + 0.5) / safeSize) * 2 - 1
      const v = ((y + 0.5) / safeSize) * 2 - 1
      const radius = Math.hypot(u, v)
      const angle = Math.atan2(v, u)
      const noise = fbm(u * 2.6 + 13.7, v * 2.6 + 4.1)
      const boundary = 0.72
        + (noise - 0.5) * 0.34
        + 0.08 * Math.sin(angle * 3 + 0.7)
        + 0.045 * Math.sin(angle * 7 - 1.2)
        + 0.025 * Math.sin(angle * 11 + 2.4)
      const edge = radius / Math.max(0.3, boundary)
      const body = 1 - smoothstep(0.34, 1.0, edge)
      const rays = Math.pow(Math.max(0, Math.sin(angle * 13 + noise * 5.2)), 8)
        * (1 - smoothstep(0.55, 1.02, edge))
        * smoothstep(0.12, 0.55, edge)
        * 0.32
      const flecks = smoothstep(0.61, 0.78, fbm(u * 8.5 + 5.2, v * 8.5 + 1.8))
        * (1 - smoothstep(0.8, 1.25, radius))
        * 0.26
      let alpha = Math.min(1, body * 0.9 + rays + flecks)
      if (radius >= 1.15 || alpha < 0.015) alpha = 0

      const ashMix = smoothstep(0.5, 1.0, edge)
      const grain = (noise - 0.5) * 14
      const index = (y * safeSize + x) * 4
      data[index] = Math.round(clamp01((core[0] + (ash[0] - core[0]) * ashMix + grain) / 255) * 255)
      data[index + 1] = Math.round(clamp01((core[1] + (ash[1] - core[1]) * ashMix + grain) / 255) * 255)
      data[index + 2] = Math.round(clamp01((core[2] + (ash[2] - core[2]) * ashMix + grain) / 255) * 255)
      data[index + 3] = Math.round(clamp01(alpha) * 255)
    }
  }

  const texture = new DataTexture(data, safeSize, safeSize, RGBAFormat, UnsignedByteType)
  texture.name = 'scorch-texture'
  texture.wrapS = ClampToEdgeWrapping
  texture.wrapT = ClampToEdgeWrapping
  texture.minFilter = LinearFilter
  texture.magFilter = LinearFilter
  texture.needsUpdate = true
  return texture
}

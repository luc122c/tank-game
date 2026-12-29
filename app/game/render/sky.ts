import {
  CanvasTexture,
  EquirectangularReflectionMapping,
  LinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three/webgpu'
import type { Texture } from 'three/webgpu'

const SKY_WIDTH = 1024
const SKY_HEIGHT = 512

function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state += 0x6d2b79f5
    let value = state
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

function drawCloud(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  width: number,
  height: number,
  light: [number, number, number],
  shadow: [number, number, number],
  alpha: number,
  rng: () => number,
  wrapWidth: number,
): void {
  const draw = (offsetX: number) => {
    ctx.save()
    ctx.translate(cx + offsetX, cy)
    const count = 18
    for (let pass = 0; pass < 2; pass += 1) {
      const color = pass === 0 ? shadow : light
      const passAlpha = pass === 0 ? alpha * 0.42 : alpha
      for (let index = 0; index < count; index += 1) {
        const t = (index + 0.5) / count - 0.5
        const px = t * width + (rng() - 0.5) * width * 0.08
        const profile = Math.sin((t + 0.5) * Math.PI)
        const py = -profile * height * 0.45 + (pass === 0 ? height * 0.24 : 0) + (rng() - 0.5) * height * 0.15
        const radius = height * (0.24 + profile * 0.26) + (rng() - 0.5) * height * 0.08
        const gradient = ctx.createRadialGradient(px, py, radius * 0.08, px, py, radius)
        gradient.addColorStop(0, `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${passAlpha})`)
        gradient.addColorStop(0.55, `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${passAlpha * 0.55})`)
        gradient.addColorStop(1, `rgba(${color[0]}, ${color[1]}, ${color[2]}, 0)`)
        ctx.fillStyle = gradient
        ctx.beginPath()
        ctx.arc(px, py, radius, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    ctx.restore()
  }

  draw(0)
  if (cx - width < 0) draw(wrapWidth)
  if (cx + width > wrapWidth) draw(-wrapWidth)
}

export function createProceduralSkyTexture(seed = 17): Texture {
  if (typeof document === 'undefined') {
    throw new Error('Procedural sky requires a browser canvas')
  }
  const canvas = document.createElement('canvas')
  canvas.width = SKY_WIDTH
  canvas.height = SKY_HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Could not create the procedural sky canvas')

  // Warm late-afternoon sky: deep blue zenith fading into a peach/orange horizon.
  const sky = ctx.createLinearGradient(0, 0, 0, SKY_HEIGHT)
  sky.addColorStop(0, '#1b4378')
  sky.addColorStop(0.25, '#3673b4')
  sky.addColorStop(0.42, '#7ab0dc')
  sky.addColorStop(0.485, '#f6c7a0')
  sky.addColorStop(0.515, '#ff9f52')
  sky.addColorStop(0.56, '#cb7658')
  sky.addColorStop(0.72, '#6f5060')
  sky.addColorStop(1, '#282532')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, SKY_WIDTH, SKY_HEIGHT)

  // The player looks toward -z, which is around u=0.25 in equirectangular space.
  const sunX = SKY_WIDTH * 0.27
  const sunY = SKY_HEIGHT * 0.455
  const glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, SKY_WIDTH * 0.21)
  glow.addColorStop(0, 'rgba(255, 250, 232, 0.98)')
  glow.addColorStop(0.05, 'rgba(255, 224, 168, 0.92)')
  glow.addColorStop(0.17, 'rgba(255, 166, 82, 0.4)')
  glow.addColorStop(0.48, 'rgba(255, 128, 8, 0.13)')
  glow.addColorStop(1, 'rgba(255, 128, 8, 0)')
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(sunX, sunY, SKY_WIDTH * 0.21, 0, Math.PI * 2)
  ctx.fill()

  const rng = mulberry32(seed)
  // Distant high wisps.
  const highClouds = [
    [0.08, 0.2, 0.2, 0.02, 0.22],
    [0.3, 0.16, 0.24, 0.022, 0.18],
    [0.56, 0.22, 0.28, 0.024, 0.2],
    [0.82, 0.17, 0.2, 0.02, 0.18],
    [0.68, 0.34, 0.18, 0.015, 0.2],
    [0.04, 0.36, 0.15, 0.014, 0.16],
  ] as const
  for (const [u, v, w, h, a] of highClouds) {
    drawCloud(
      ctx,
      u * SKY_WIDTH,
      v * SKY_HEIGHT,
      w * SKY_WIDTH,
      h * SKY_HEIGHT,
      [255, 240, 226],
      [116, 126, 156],
      a,
      rng,
      SKY_WIDTH,
    )
  }

  // Low cumulus bands catching the warm horizon light.
  const lowClouds = [
    [0.2, 0.42, 0.23, 0.045, 0.36],
    [0.43, 0.44, 0.2, 0.04, 0.32],
    [0.7, 0.41, 0.26, 0.05, 0.36],
    [0.92, 0.445, 0.18, 0.035, 0.28],
    [0.57, 0.37, 0.13, 0.025, 0.22],
  ] as const
  for (const [u, v, w, h, a] of lowClouds) {
    drawCloud(
      ctx,
      u * SKY_WIDTH,
      v * SKY_HEIGHT,
      w * SKY_WIDTH,
      h * SKY_HEIGHT,
      [255, 222, 184],
      [154, 112, 116],
      a,
      rng,
      SKY_WIDTH,
    )
  }

  // Sun core over the horizon haze.
  const core = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, SKY_HEIGHT * 0.052)
  core.addColorStop(0, 'rgba(255, 253, 242, 1)')
  core.addColorStop(0.55, 'rgba(255, 233, 190, 0.95)')
  core.addColorStop(1, 'rgba(255, 190, 120, 0)')
  ctx.fillStyle = core
  ctx.beginPath()
  ctx.arc(sunX, sunY, SKY_HEIGHT * 0.052, 0, Math.PI * 2)
  ctx.fill()

  // Soft warm haze along the horizon band.
  const haze = ctx.createLinearGradient(0, SKY_HEIGHT * 0.43, 0, SKY_HEIGHT * 0.58)
  haze.addColorStop(0, 'rgba(255, 191, 130, 0)')
  haze.addColorStop(0.48, 'rgba(255, 191, 130, 0.24)')
  haze.addColorStop(1, 'rgba(255, 150, 92, 0)')
  ctx.fillStyle = haze
  ctx.fillRect(0, SKY_HEIGHT * 0.43, SKY_WIDTH, SKY_HEIGHT * 0.15)

  const texture = new CanvasTexture(canvas)
  texture.name = 'procedural-sky'
  texture.mapping = EquirectangularReflectionMapping
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = RepeatWrapping
  texture.minFilter = LinearFilter
  texture.magFilter = LinearFilter
  texture.needsUpdate = true
  return texture
}

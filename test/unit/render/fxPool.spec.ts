import { expect, it } from 'vitest'
import { DataTexture, Mesh, PlaneGeometry, Scene } from 'three/webgpu'
import type { MeshBasicMaterial } from 'three/webgpu'
import { FxPool, FxSystem } from '~/game/render/fx'

it('never exceeds capacity and recycles the oldest active item predictably', () => {
  const created: number[] = []
  const pool = new FxPool<number>(2, (index) => {
    created.push(index)
    return index
  })
  expect(pool.capacity).toBe(2)
  expect(created).toEqual([0, 1])
  expect(pool.activeCount).toBe(0)

  // Free items are handed out LIFO on first use; once full, the oldest active item is recycled.
  expect(pool.acquire()).toBe(1)
  expect(pool.acquire()).toBe(0)
  expect(pool.activeCount).toBe(2)
  expect(pool.acquire()).toBe(1)
  expect(pool.acquire()).toBe(0)
  expect(pool.activeCount).toBe(2)

  const visited: number[] = []
  pool.forEachActive((item) => visited.push(item))
  expect(visited).toEqual([1, 0])

  pool.release(1)
  expect(pool.activeCount).toBe(1)
  pool.release(99)
  expect(pool.activeCount).toBe(1)
  expect(pool.acquire()).toBe(1)
  expect(pool.activeCount).toBe(2)
  const visitedAfter: number[] = []
  pool.forEachActive((item) => visitedAfter.push(item))
  expect(visitedAfter).toEqual([0, 1])
  pool.release(0)
  pool.release(1)
  expect(pool.activeCount).toBe(0)
})

it('guards zero and negative capacities', () => {
  for (const capacity of [0, -3, Number.NaN]) {
    const pool = new FxPool<number>(capacity, () => 1)
    expect(pool.capacity).toBe(0)
    expect(pool.acquire()).toBeNull()
    expect(pool.activeCount).toBe(0)
    let visits = 0
    pool.forEachActive(() => {
      visits += 1
    })
    expect(visits).toBe(0)
    pool.release(1)
  }
})

it('spawns pooled FX, expires them, respects reduced motion for shake and rebuilds pools on quality changes', () => {
  const scene = new Scene()
  const fx = new FxSystem(scene, { quality: 'high', reducedMotion: false })
  expect(fx.group.parent).toBe(scene)
  expect(fx.activeParticleCount).toBe(0)

  fx.handleEvents([{ type: 'explosion', x: 0, y: 1, z: 0, radius: 4 }])
  expect(fx.activeParticleCount).toBeGreaterThan(0)
  expect(fx.currentShakeAmplitude).toBeGreaterThan(0)

  const decal = fx.group.children.find((child) => child.name === 'fx-decal' && child.visible) as Mesh | undefined
  expect(decal).toBeTruthy()
  expect(decal!.geometry).toBeInstanceOf(PlaneGeometry)
  const decalMaterial = decal!.material as MeshBasicMaterial
  expect(decalMaterial.map).toBeInstanceOf(DataTexture)
  expect(decalMaterial.map?.name).toBe('scorch-texture')

  fx.setReducedMotion(true)
  expect(fx.currentShakeAmplitude).toBe(0)
  expect(fx.getShakeOffset()).toEqual({ x: 0, y: 0, z: 0 })
  fx.update(0.05)
  for (let index = 0; index < 170; index += 1) fx.update(0.1)
  expect(fx.activeParticleCount).toBe(0)

  fx.setReducedMotion(false)
  fx.handleEvents([{ type: 'building-collapsed', id: 'tower', defIndex: 0, x: 0, z: 0, points: 200 }])
  expect(fx.activeParticleCount).toBeGreaterThan(0)
  expect(fx.currentShakeAmplitude).toBeGreaterThan(0)

  fx.setQuality('low')
  expect(fx.activeParticleCount).toBe(0)
  expect(fx.group.parent).toBe(scene)
  fx.setQuality('low')
  expect(fx.group.parent).toBe(scene)

  fx.handleEvents([
    { type: 'shot-fired', ownerId: 'p0', weapon: 'cannon', x: 0, y: 1.4, z: 0 },
    { type: 'prop-destroyed', id: 'prop', defIndex: 0, x: 0, z: 0, points: 5 },
    { type: 'pickup-collected', id: 'pk-1', kind: 'rotary' },
    { type: 'tank-respawned', participantId: 'p0', x: 0, z: 0 },
  ])
  expect(fx.activeParticleCount).toBeGreaterThan(0)
  fx.dispose()
  expect(fx.group.parent).toBeNull()
})

it('resets active effects, shake and visibility without disposing the pools', () => {
  const scene = new Scene()
  const fx = new FxSystem(scene, { quality: 'high', reducedMotion: false })
  fx.handleEvents([{ type: 'building-collapsed', id: 'tower', defIndex: 0, x: 0, z: 0, points: 200 }])
  expect(fx.activeParticleCount).toBeGreaterThan(0)
  expect(fx.currentShakeAmplitude).toBeGreaterThan(0)
  expect(fx.group.children.some((child) => child.visible)).toBe(true)

  fx.reset()
  expect(fx.activeParticleCount).toBe(0)
  expect(fx.currentShakeAmplitude).toBe(0)
  expect(fx.group.parent).toBe(scene)
  expect(fx.group.children.every((child) => !child.visible)).toBe(true)

  fx.handleEvents([{ type: 'explosion', x: 0, y: 1, z: 0, radius: 2 }])
  expect(fx.activeParticleCount).toBeGreaterThan(0)
  fx.dispose()
})

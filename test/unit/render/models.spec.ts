import { expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { Box3, Vector3 } from 'three/webgpu'
import { createMaterials } from '~/game/render/materials'
import {
  buildConstructionWalker,
  buildHeroBuilding,
  buildPerch,
  buildPickup,
  buildProjectile,
  buildProp,
  buildSkitter,
  buildGantryWalker,
  buildTank,
  countTriangles,
} from '~/game/render/models'
import type { Group, Mesh, Object3D } from 'three/webgpu'

function assertFiniteBounds(group: Object3D) {
  const box = new Box3().setFromObject(group)
  expect(box.isEmpty()).toBe(false)
  for (const vector of [box.min, box.max]) {
    expect(Number.isFinite(vector.x)).toBe(true)
    expect(Number.isFinite(vector.y)).toBe(true)
    expect(Number.isFinite(vector.z)).toBe(true)
  }
  const size = box.getSize(new Vector3())
  expect(size.x).toBeGreaterThan(0)
  expect(size.y).toBeGreaterThan(0)
  expect(size.z).toBeGreaterThan(0)
}

it('creates shared flat-shaded materials with distinct player and ally accents', () => {
  const materials = createMaterials()
  const accents = [
    materials.playerAccent,
    ...materials.allyAccents,
  ]
  const colors = accents.map((material) => `#${material.color.getHexString()}`)
  expect(new Set(colors).size).toBe(colors.length)
  expect(materials.allyAccents.map((material) => material.userData.accentId)).toEqual(['ally-0', 'ally-1', 'ally-2'])
  expect(materials.playerHull.flatShading).toBe(true)
  expect(materials.enemyRed.flatShading).toBe(true)
  expect(materials.playerHull.color.getHexString()).toBe('ff8008')
  expect(materials.lockMarker.color.getHexString()).toBe('ffb066')
  expect(materials.corridor.color.getHexString()).toBe('ff8008')
  expect(materials.playerHull.color.getHexString()).not.toBe(materials.allyHull.color.getHexString())
})

it('builds a distinct low-poly tank for the player and each wingman within budget', () => {
  const player = buildTank('player')
  const allies = [0, 1, 2].map((index) => buildTank('ally', index as 0 | 1 | 2))
  const all = [player, ...allies]
  for (const tank of all) {
    expect(tank).toBeInstanceOf(Object)
    expect(tank.userData.role).toBe('tank')
    expect(tank.getObjectByName('hull')).toBeTruthy()
    expect(tank.getObjectByName('turret')).toBeTruthy()
    expect(tank.getObjectByName('barrel')).toBeTruthy()
    expect(tank.getObjectByName('roof-marker')).toBeTruthy()
    expect(countTriangles(tank)).toBeGreaterThan(20)
    expect(countTriangles(tank)).toBeLessThanOrEqual(1500)
    assertFiniteBounds(tank)
    expect((tank.getObjectByName('hull') as Mesh).castShadow).toBe(true)
    expect((tank.getObjectByName('track-left') as Mesh).geometry.type).toBe('ExtrudeGeometry')
    expect((tank.getObjectByName('track-right') as Mesh).geometry.type).toBe('ExtrudeGeometry')
    expect(tank.getObjectByName('turret-ring')).toBeTruthy()
    expect(tank.getObjectByName('gun-mantlet')).toBeTruthy()
    expect(tank.getObjectByName('muzzle-brake')).toBeTruthy()
  }
  expect(player.userData).toMatchObject({ variant: 'player', allyIndex: null, accentId: 'player-accent', markerCount: 0 })
  expect(allies.map((tank) => `${tank.userData.accentId}|${tank.userData.accentColor}`)).toHaveLength(3)
  expect(new Set(allies.map((tank) => tank.userData.accentId)).size).toBe(3)
  expect(new Set(allies.map((tank) => tank.userData.accentColor)).size).toBe(3)
  expect(new Set(allies.map((tank) => tank.userData.markerCount))).toEqual(new Set([1, 2, 3]))
  expect(new Set(allies.map((tank) => tank.name)).size).toBe(3)
})

it('builds the final boss as an open-frame gantry, not a facade building', () => {
  const boss = buildGantryWalker()
  const forbiddenNames = ['tower-body', 'tower-crown', 'roof-slab', 'window-band-0']
  boss.traverse((child) => {
    const mesh = child as Mesh
    if (!mesh.isMesh) return
    expect(forbiddenNames).not.toContain(mesh.name)
    expect((mesh.material as { name?: string }).name).not.toBe('city-facade')
  })
  expect(boss.getObjectByName('leg-upper-left')).toBeTruthy()
  expect(boss.getObjectByName('eye')).toBeTruthy()
})

it('builds low-poly drones, bosses, buildings, props, pickups and projectiles within budgets', () => {
  const skitter = buildSkitter()
  const perch = buildPerch()
  const miniBoss = buildConstructionWalker()
  const boss = buildGantryWalker()
  expect(skitter.userData).toMatchObject({ role: 'enemy', kind: 'skitter' })
  expect(perch.userData).toMatchObject({ role: 'enemy', kind: 'perch' })
  expect(miniBoss.userData).toMatchObject({ role: 'enemy', kind: 'mini-boss' })
  expect(boss.userData).toMatchObject({ role: 'enemy', kind: 'boss' })

  expect(countTriangles(skitter)).toBeGreaterThan(300)
  expect(countTriangles(skitter)).toBeLessThanOrEqual(2000)
  expect(countTriangles(perch)).toBeGreaterThan(500)
  expect(countTriangles(perch)).toBeLessThanOrEqual(2500)
  expect(countTriangles(miniBoss)).toBeGreaterThan(300)
  expect(countTriangles(miniBoss)).toBeLessThanOrEqual(5000)
  expect(countTriangles(boss)).toBeGreaterThan(300)
  expect(countTriangles(boss)).toBeLessThanOrEqual(9000)
  for (const model of [skitter, perch, miniBoss, boss]) assertFiniteBounds(model)

  expect(skitter.getObjectByName('carapace')).toBeTruthy()
  expect(skitter.getObjectByName('eye')).toBeTruthy()
  for (const leg of ['front-left', 'front-right', 'mid-left', 'mid-right', 'rear-left', 'rear-right']) {
    expect(skitter.getObjectByName(`leg-${leg}`)).toBeTruthy()
  }
  expect((skitter.getObjectByName('leg-front-left') as Mesh).userData).toMatchObject({ walkerLeg: true, walkPhase: 0 })
  expect((skitter.getObjectByName('leg-front-right') as Mesh).userData).toMatchObject({ walkerLeg: true, walkPhase: Math.PI })
  expect(perch.getObjectByName('guard-ring')).toBeTruthy()
  expect(perch.getObjectByName('thruster')).toBeTruthy()
  expect(perch.getObjectByName('eye')).toBeTruthy()

  const sharedMaterials = createMaterials()
  expect((buildPerch(sharedMaterials).getObjectByName('guard-ring') as Mesh).material).toBe(sharedMaterials.enemyPurple)
  const volatilePerch = buildPerch(sharedMaterials, true)
  expect(volatilePerch.userData.volatile).toBe(true)
  expect((volatilePerch.getObjectByName('guard-ring') as Mesh).material).toBe(sharedMaterials.enemyRed)

  let skitterShadows = 0
  skitter.traverse((child) => {
    if ((child as Mesh).isMesh && (child as Mesh).castShadow) skitterShadows += 1
  })
  expect(skitterShadows).toBe(0)
  let bossShadows = 0
  boss.traverse((child) => {
    if ((child as Mesh).isMesh && (child as Mesh).castShadow) bossShadows += 1
  })
  expect(bossShadows).toBeGreaterThan(0)

  for (const index of [0, 1, 2]) {
    const building = buildHeroBuilding(index)
    expect(building.userData).toMatchObject({ role: 'hero-building', index })
    expect(countTriangles(building)).toBeGreaterThan(10)
    expect(countTriangles(building)).toBeLessThanOrEqual(1200)
    assertFiniteBounds(building)
  }

  for (const index of [0, 1, 2, 3]) {
    const prop = buildProp(index)
    expect(prop.userData).toMatchObject({ role: 'prop', index })
    expect(countTriangles(prop)).toBeGreaterThan(0)
    assertFiniteBounds(prop)
  }

  for (const kind of ['rotary', 'siege-rocket'] as const) {
    const pickup = buildPickup(kind)
    expect(pickup.userData).toMatchObject({ role: 'pickup', kind })
    expect(countTriangles(pickup)).toBeGreaterThan(0)
    expect(countTriangles(pickup)).toBeLessThanOrEqual(1500)
    assertFiniteBounds(pickup)
  }
  const rotary = buildPickup('rotary')
  expect(rotary.getObjectByName('rotary-gun')).toBeTruthy()
  for (let index = 0; index < 6; index += 1) {
    expect(rotary.getObjectByName(`barrel-${index}`)).toBeTruthy()
  }
  expect(rotary.getObjectByName('barrel-clamp-front')).toBeTruthy()
  expect(rotary.getObjectByName('ammo-drum')).toBeTruthy()
  expect(rotary.getObjectByName('beacon-ring')).toBeUndefined()
  const shell = rotary.getObjectByName('pickup-shell') as Mesh
  expect(shell).toBeTruthy()
  const shellMaterial = shell.material as { transparent?: boolean; opacity?: number }
  expect(shellMaterial.transparent).toBe(true)
  expect(shellMaterial.opacity).toBeGreaterThanOrEqual(0.1)
  expect(shellMaterial.opacity).toBeLessThanOrEqual(0.25)

  const siege = buildPickup('siege-rocket')
  expect(siege.getObjectByName('rocket-body')).toBeTruthy()
  expect(siege.getObjectByName('rocket-nose')).toBeTruthy()
  expect(siege.getObjectByName('rocket-band')).toBeTruthy()
  expect(siege.getObjectByName('rocket-nozzle')).toBeTruthy()
  expect(siege.getObjectByName('icon-rocket')).toBeUndefined()
  for (let index = 0; index < 4; index += 1) {
    expect(siege.getObjectByName(`rocket-fin-${index}`)).toBeTruthy()
  }
  expect(siege.getObjectByName('beacon-ring')).toBeUndefined()
  expect(siege.getObjectByName('pickup-shell')).toBeTruthy()

  for (const kind of ['cannon', 'rotary', 'siege-rocket', 'enemy'] as const) {
    const projectile = buildProjectile(kind)
    expect(projectile.userData).toMatchObject({ role: 'projectile', kind })
    expect(countTriangles(projectile)).toBeGreaterThan(0)
    assertFiniteBounds(projectile)
    if (kind === 'siege-rocket') {
      expect((projectile.getObjectByName('rocket-body') as Mesh).rotation.x).toBeCloseTo(-Math.PI / 2)
    }
  }

  const heroBuilding = buildHeroBuilding(0)
  const partBounds = (name: string) => new Box3().setFromObject(heroBuilding.getObjectByName(name)!)
  const body = partBounds('body')
  const roof = partBounds('roof')
  expect(roof.min.y).toBeLessThan(body.max.y)
  expect(roof.max.y).toBeGreaterThan(body.max.y)
  const roofVent = partBounds('roof-vent')
  expect(roofVent.min.y).toBeLessThan(roof.max.y)
  expect(roofVent.max.y).toBeGreaterThan(roof.max.y)
  for (let floor = 0; floor < 4; floor += 1) {
    const front = partBounds(`window-band-${floor}`)
    const side = partBounds(`window-side-${floor}`)
    expect(front.min.z).toBeLessThan(body.min.z)
    expect(front.max.z).toBeGreaterThan(body.min.z)
    expect(front.min.x).toBeGreaterThan(body.min.x)
    expect(front.max.x).toBeLessThan(body.max.x)
    expect(side.min.x).toBeLessThan(body.max.x)
    expect(side.max.x).toBeGreaterThan(body.max.x)
    expect(side.min.z).toBeGreaterThan(body.min.z)
    expect(side.max.z).toBeLessThan(body.max.z)
    expect(side.min.x).toBeGreaterThan(front.max.x)
    expect(side.min.z).toBeGreaterThan(front.max.z)
  }

  const shadowedGroups: Group[] = [miniBoss, boss, buildHeroBuilding(0)]
  for (const group of shadowedGroups) {
    let shadows = 0
    group.traverse((child) => {
      if ((child as Mesh).isMesh && (child as Mesh).castShadow) shadows += 1
    })
    expect(shadows).toBeGreaterThan(0)
  }
})

it('uses three/webgpu imports only and avoids WebGL-only shader/post-processing APIs in render files', () => {
  const dir = join(process.cwd(), 'app/game/render')
  const files = readdirSync(dir).filter((entry) => entry.endsWith('.ts'))
  expect(files).toEqual(expect.arrayContaining(['materials.ts', 'models.ts', 'cityScene.ts', 'renderer.ts']))
  for (const file of files) {
    const source = readFileSync(join(dir, file), 'utf8')
    expect(source, `${file} must not import the WebGL-only three entry`).not.toMatch(/from\s+['"]three['"]/)
    expect(source, `${file} must not use ShaderMaterial`).not.toContain('ShaderMaterial')
    expect(source, `${file} must not use RawShaderMaterial`).not.toContain('RawShaderMaterial')
    expect(source, `${file} must not use onBeforeCompile`).not.toContain('onBeforeCompile')
    expect(source, `${file} must not use EffectComposer`).not.toContain('EffectComposer')
    if (file !== 'camera.ts') {
      expect(source, `${file} must import Three from three/webgpu`).toContain("from 'three/webgpu'")
    }
  }
  const renderer = readFileSync(join(dir, 'renderer.ts'), 'utf8')
  expect(renderer).toContain('new WebGPURenderer')
  expect(renderer).toContain('await renderer.init()')
  expect(renderer).toContain('isWebGPUBackend')
  expect(renderer).toContain('forceWebGL')
  expect(renderer).toContain("console.info(")
  expect(renderer).toContain('getBackendInfo')
})

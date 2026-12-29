import { expect, it } from 'vitest'
import { Box3 } from 'three/webgpu'
import { buildCityScene } from '~/game/render/cityScene'
import { createMaterials } from '~/game/render/materials'
import { CITY_LEVEL } from '~/game/levels/city'

it('builds the diorama, skyline, destructibles and visual-only colliders from level data', () => {
  const materials = createMaterials()
  const scene = buildCityScene(CITY_LEVEL, materials)
  expect(scene.group.name).toBe('city-scene')
  expect(scene.skyline.name).toBe('skyline')
  expect(scene.skyline.children.length).toBeGreaterThanOrEqual(20)
  expect(scene.collidersForVisualsOnly.length).toBeGreaterThanOrEqual(CITY_LEVEL.heroBuildings.length + CITY_LEVEL.props.length)
  const groundBox = new Box3().setFromObject(scene.group.getObjectByName('ground')!)
  expect(groundBox.max.y).toBeCloseTo(0, 5)
  expect(scene.group.getObjectByName('ground')).toBeTruthy()
  for (const tower of scene.skyline.children) {
    const towerBox = new Box3().setFromObject(tower)
    expect(towerBox.min.x, `ground misses ${tower.name} west edge`).toBeGreaterThanOrEqual(groundBox.min.x)
    expect(towerBox.max.x, `ground misses ${tower.name} east edge`).toBeLessThanOrEqual(groundBox.max.x)
    expect(towerBox.min.z, `ground misses ${tower.name} north edge`).toBeGreaterThanOrEqual(groundBox.min.z)
    expect(towerBox.max.z, `ground misses ${tower.name} south edge`).toBeLessThanOrEqual(groundBox.max.z)
  }

  const destructibles: string[] = []
  scene.group.traverse((object) => {
    if (typeof object.userData.destructibleId === 'string') destructibles.push(object.userData.destructibleId)
  })
  expect(destructibles).toEqual(expect.arrayContaining([
    ...CITY_LEVEL.props.map((prop) => prop.id),
    ...CITY_LEVEL.heroBuildings.map((building) => building.id),
  ]))

  const building = scene.group.children.find((child) => child.userData.destructibleId === CITY_LEVEL.heroBuildings[0]!.id)!
  const rubble = scene.group.getObjectByName('rubble-0')!
  expect(building.visible).toBe(true)
  expect(rubble.visible).toBe(false)
  const startX = building.position.x
  scene.updateBuildingCollapse(0)
  expect(building.userData.collapsed).toBe(true)
  expect(building.visible).toBe(true)
  scene.update(0.4)
  expect(building.rotation.z).not.toBe(0)
  expect(building.position.x).not.toBe(startX)
  for (let step = 0; step < 10; step += 1) scene.update(0.25)
  expect(building.visible).toBe(false)
  expect(rubble.visible).toBe(true)
  scene.updateBuildingCollapse(0)
  expect(building.userData.collapsed).toBe(true)
  expect(scene.visible).not.toBe(false)

  scene.reset()
  expect(building.visible).toBe(true)
  expect(building.rotation.x).toBe(0)
  expect(building.rotation.z).toBe(0)
  expect(building.position.x).toBe(CITY_LEVEL.heroBuildings[0]!.x)
  expect(building.position.y).toBe(0)
  expect(building.userData.collapsed).toBe(false)
  expect(rubble.visible).toBe(false)
  scene.updateBuildingCollapse(0)
  expect(building.userData.collapsed).toBe(true)
})

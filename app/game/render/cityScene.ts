import { BoxGeometry, Group, Mesh } from 'three/webgpu'
import type { Object3D } from 'three/webgpu'
import type { LevelDefinition } from '../types'
import type { GameMaterials } from './materials'
import { buildHeroBuilding, buildProp } from './models'

export type CityScene = {
  group: Group
  skyline: Group
  collidersForVisualsOnly: Object3D[]
  updateBuildingCollapse: (index: number) => void
}

function addBox(
  parent: Object3D,
  width: number,
  height: number,
  depth: number,
  x: number,
  y: number,
  z: number,
  material: GameMaterials[keyof GameMaterials],
  name: string,
  receiveShadow = false,
): Mesh {
  const mesh = new Mesh(new BoxGeometry(width, height, depth), material as never)
  mesh.name = name
  mesh.position.set(x, y, z)
  mesh.receiveShadow = receiveShadow
  parent.add(mesh)
  return mesh
}

export function buildCityScene(level: LevelDefinition, materials: GameMaterials): CityScene {
  const group = new Group()
  group.name = 'city-scene'
  const skyline = new Group()
  skyline.name = 'skyline'
  const collidersForVisualsOnly: Object3D[] = []
  const buildings = new Map<number, Group>()

  const halfW = level.arena.width / 2
  const halfD = level.arena.depth / 2

  // Ground and roads (top of the ground slab sits at y=0).
  const ground = addBox(
    group,
    level.arena.width + 40,
    0.5,
    level.arena.depth + 40,
    0,
    -0.25,
    0,
    materials.roadAsphalt,
    'ground',
    true,
  )
  ground.receiveShadow = true

  for (let z = -halfD + 4; z <= halfD - 4; z += 6) {
    addBox(group, 0.32, 0.04, 2.2, 0, 0.02, z, materials.roadAccent, `lane-dash-${z}`)
  }
  addBox(group, 0.18, 0.03, level.arena.depth - 4, -halfW * 0.45, 0.015, 0, materials.cityConcrete, 'lane-edge-left')
  addBox(group, 0.18, 0.03, level.arena.depth - 4, halfW * 0.45, 0.015, 0, materials.cityConcrete, 'lane-edge-right')

  // Visible arena boundary; collision in the sim is the invisible arena clamp.
  const boundary = new Group()
  boundary.name = 'arena-boundary'
  group.add(boundary)
  const edges: Mesh[] = [
    addBox(boundary, 0.8, 0.8, level.arena.depth + 1, -(halfW + 0.4), 0.4, 0, materials.cityConcrete, 'boundary-west'),
    addBox(boundary, 0.8, 0.8, level.arena.depth + 1, halfW + 0.4, 0.4, 0, materials.cityConcrete, 'boundary-east'),
    addBox(boundary, level.arena.width + 1, 0.8, 0.8, 0, 0.4, -(halfD + 0.4), materials.cityConcrete, 'boundary-north'),
    addBox(boundary, level.arena.width + 1, 0.8, 0.8, 0, 0.4, halfD + 0.4, materials.cityConcrete, 'boundary-south'),
  ]
  for (const edge of edges) collidersForVisualsOnly.push(edge)

  // Destructible street props and hero buildings from data definitions.
  level.props.forEach((prop, index) => {
    const object = buildProp(index, materials)
    object.position.set(prop.x, 0, prop.z)
    const scale = Math.max(0.65, Math.min(1.6, prop.radius))
    object.scale.setScalar(scale)
    object.userData.destructibleId = prop.id
    object.userData.destructibleKind = 'prop'
    object.userData.defIndex = index
    group.add(object)
    collidersForVisualsOnly.push(object)
  })

  level.heroBuildings.forEach((building, index) => {
    const object = buildHeroBuilding(index, materials)
    const baseHeight = Number(object.userData.baseHeight || 18)
    object.position.set(building.x, 0, building.z)
    object.scale.set(building.width / 6, building.height / baseHeight, building.depth / 6)
    object.userData.destructibleId = building.id
    object.userData.destructibleKind = 'hero-building'
    object.userData.defIndex = index
    object.userData.collapsed = false
    group.add(object)
    buildings.set(index, object)
    collidersForVisualsOnly.push(object)
  })

  // Far skyline beyond the playable arena: non-colliding visual context only.
  const towerCount = 28
  for (let index = 0; index < towerCount; index += 1) {
    const angle = (index / towerCount) * Math.PI * 2
    const ring = 1 + (index % 3) * 0.2
    const x = Math.cos(angle) * (halfW + 18) * ring
    const z = Math.sin(angle) * (halfD + 18) * ring
    const height = 8 + ((index * 7) % 18)
    const width = 4 + (index % 3) * 1.2
    const depth = 4 + ((index + 1) % 3) * 1.2
    const tower = addBox(
      skyline,
      width,
      height,
      depth,
      x,
      height / 2,
      z,
      index % 2 === 0 ? materials.cityFacade : materials.cityConcrete,
      `skyline-tower-${index}`,
    )
    tower.receiveShadow = false
    if (index % 4 === 0) {
      addBox(skyline, width * 0.5, 0.6, depth * 0.5, x, height + 0.3, z, materials.cityConcrete, `skyline-roof-${index}`)
    }
  }
  group.add(skyline)

  function updateBuildingCollapse(index: number): void {
    const building = buildings.get(index)
    if (!building) return
    building.userData.collapsed = true
    building.visible = false
  }

  return { group, skyline, collidersForVisualsOnly, updateBuildingCollapse }
}

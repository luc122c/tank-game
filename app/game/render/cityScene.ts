import { BoxGeometry, Group, Mesh } from 'three/webgpu'
import type { Object3D } from 'three/webgpu'
import type { LevelDefinition } from '../types'
import type { GameMaterials } from './materials'
import { buildHeroBuilding, buildProp } from './models'
import type { VehicleTemplate } from './vehicleModel'

export type CityScene = {
  group: Group
  skyline: Group
  collidersForVisualsOnly: Object3D[]
  updateBuildingCollapse: (index: number) => void
  reset: () => void
  update: (dt: number) => void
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

export function buildCityScene(level: LevelDefinition, materials: GameMaterials, vehicleTemplate: VehicleTemplate | null = null): CityScene {
  const group = new Group()
  group.name = 'city-scene'
  const skyline = new Group()
  skyline.name = 'skyline'
  const collidersForVisualsOnly: Object3D[] = []
  const buildings = new Map<number, Group>()
  const collapsing: {
    building: Group
    baseX: number
    baseY: number
    baseScaleY: number
    elapsed: number
    duration: number
    tiltDir: number
    rubble: Group | null
  }[] = []

  const halfW = level.arena.width / 2
  const halfD = level.arena.depth / 2
  const skylineRings = [1, 1.2, 1.4] as const
  const skylineMaxRing = Math.max(...skylineRings)
  const groundWidth = Math.max(level.arena.width + 40, ((halfW + 18) * skylineMaxRing + 12) * 2)
  const groundDepth = Math.max(level.arena.depth + 40, ((halfD + 18) * skylineMaxRing + 12) * 2)

  // Ground and roads (top of the ground slab sits at y=0). Extend beyond the arena so distant skyline towers stand on it.
  const ground = addBox(
    group,
    groundWidth,
    0.5,
    groundDepth,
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
    const object = buildProp(index, materials, vehicleTemplate)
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

    const rubble = new Group()
    rubble.name = `rubble-${index}`
    rubble.visible = false
    rubble.position.set(building.x, 0, building.z)
    const rubblePieces = [
      { x: 0, z: 0, w: building.width * 0.55, h: 0.6, d: building.depth * 0.45 },
      { x: -building.width * 0.3, z: building.depth * 0.2, w: building.width * 0.32, h: 0.45, d: building.depth * 0.3 },
      { x: building.width * 0.32, z: -building.depth * 0.18, w: building.width * 0.28, h: 0.4, d: building.depth * 0.32 },
    ]
    for (const [pieceIndex, piece] of rubblePieces.entries()) {
      const mesh = addBox(
        rubble,
        piece.w,
        piece.h,
        piece.d,
        piece.x,
        piece.h / 2,
        piece.z,
        materials.buildingConcrete,
        `rubble-piece-${index}-${pieceIndex}`,
        true,
      )
      mesh.rotation.y = (pieceIndex - 1) * 0.22
    }
    object.userData.rubbleGroup = rubble
    group.add(rubble)
  })

  // Far skyline beyond the playable arena: non-colliding visual context only.
  const towerCount = 28
  for (let index = 0; index < towerCount; index += 1) {
    const angle = (index / towerCount) * Math.PI * 2
    const ring = skylineRings[index % skylineRings.length]!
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

  function reset(): void {
    collapsing.length = 0
    level.heroBuildings.forEach((def, index) => {
      const building = buildings.get(index)
      if (!building) return
      const baseHeight = Number(building.userData.baseHeight || 18)
      building.visible = true
      building.position.set(def.x, 0, def.z)
      building.rotation.set(0, 0, 0)
      building.scale.set(def.width / 6, def.height / baseHeight, def.depth / 6)
      building.userData.collapsed = false
      const rubble = (building.userData.rubbleGroup as Group | undefined) ?? null
      if (rubble) rubble.visible = false
    })
  }

  function updateBuildingCollapse(index: number): void {
    const building = buildings.get(index)
    if (!building || building.userData.collapsed) return
    building.userData.collapsed = true
    const rubble = (building.userData.rubbleGroup as Group | undefined) ?? null
    if (rubble) rubble.visible = false
    collapsing.push({
      building,
      baseX: building.position.x,
      baseY: building.position.y,
      baseScaleY: building.scale.y,
      elapsed: 0,
      duration: 1.2,
      tiltDir: index % 2 === 0 ? 1 : -1,
      rubble,
    })
  }

  function update(dt: number): void {
    if (!Number.isFinite(dt) || dt <= 0) return
    const safeDt = Math.min(0.25, dt)
    for (let index = collapsing.length - 1; index >= 0; index -= 1) {
      const collapse = collapsing[index]!
      collapse.elapsed += safeDt
      const progress = Math.min(1, collapse.elapsed / collapse.duration)
      collapse.building.rotation.z = collapse.tiltDir * 0.52 * progress * progress
      collapse.building.rotation.x = 0.12 * progress
      collapse.building.position.x = collapse.baseX + collapse.tiltDir * 1.1 * progress
      collapse.building.position.y = collapse.baseY - 1.1 * progress
      collapse.building.scale.y = collapse.baseScaleY * (1 - 0.22 * progress)
      if (progress >= 1) {
        collapse.building.visible = false
        if (collapse.rubble) collapse.rubble.visible = true
        collapsing.splice(index, 1)
      }
    }
  }

  return { group, skyline, collidersForVisualsOnly, updateBuildingCollapse, reset, update }
}

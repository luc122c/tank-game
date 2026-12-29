import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  SphereGeometry,
  TorusGeometry,
} from 'three/webgpu'
import type { BufferGeometry, Material, Object3D } from 'three/webgpu'
import type { PickupKind, WeaponId } from '../types'
import { createMaterials } from './materials'
import type { GameMaterials } from './materials'

function addPart(
  parent: Object3D,
  geometry: BufferGeometry,
  material: Material,
  name: string,
  x = 0,
  y = 0,
  z = 0,
  castShadow = false,
): Mesh {
  const mesh = new Mesh(geometry, material)
  mesh.name = name
  mesh.position.set(x, y, z)
  mesh.castShadow = castShadow
  mesh.receiveShadow = false
  parent.add(mesh)
  return mesh
}

export function countTriangles(root: Object3D): number {
  let triangles = 0
  root.traverse((object) => {
    const mesh = object as unknown as Mesh
    if (!mesh.isMesh || !mesh.geometry) return
    const geometry = mesh.geometry
    const index = geometry.index
    if (index) {
      triangles += index.count / 3
      return
    }
    const position = geometry.getAttribute('position')
    if (position) triangles += position.count / 3
  })
  return Math.round(triangles)
}

export function buildTank(
  variant: 'player' | 'ally',
  allyIndex: 0 | 1 | 2 = 0,
  materials: GameMaterials = createMaterials(),
): Group {
  const group = new Group()
  const isPlayer = variant === 'player'
  const accent = isPlayer
    ? materials.playerAccent
    : (materials.allyAccents[allyIndex] ?? materials.allyAccents[0]!)
  const hullMaterial = isPlayer ? materials.playerHull : materials.allyHull
  const accentId = typeof accent.userData.accentId === 'string' ? accent.userData.accentId : 'player-accent'
  const markerCount = isPlayer ? 0 : allyIndex + 1

  group.name = isPlayer ? 'tank-player' : `tank-ally-${allyIndex}`
  group.userData = {
    role: 'tank',
    variant,
    allyIndex: isPlayer ? null : allyIndex,
    accentId,
    accentColor: `#${accent.color.getHexString()}`,
    markerCount,
  }

  addPart(group, new BoxGeometry(2.4, 0.8, 3.2), hullMaterial, 'hull', 0, 0.7, 0, true)
  addPart(group, new BoxGeometry(0.45, 0.6, 3.4), materials.track, 'track-left', -1.35, 0.45, 0, true)
  addPart(group, new BoxGeometry(0.45, 0.6, 3.4), materials.track, 'track-right', 1.35, 0.45, 0, true)
  addPart(group, new BoxGeometry(0.16, 0.14, 2.2), accent, 'accent-stripe-left', -0.72, 1.14, 0.1, true)
  addPart(group, new BoxGeometry(0.16, 0.14, 2.2), accent, 'accent-stripe-right', 0.72, 1.14, 0.1, true)

  const turret = addPart(group, new CylinderGeometry(0.65, 0.8, 0.5, 8), hullMaterial, 'turret', 0, 1.35, 0.1, true)
  turret.rotation.y = Math.PI / 8
  const barrel = addPart(group, new CylinderGeometry(0.16, 0.18, 2.2, 8), materials.enemyDark, 'barrel', 0, 1.55, -1.35, true)
  barrel.rotation.x = Math.PI / 2

  const marker = new Group()
  marker.name = 'roof-marker'
  marker.position.set(0, 1.68, 0.35)
  group.add(marker)
  if (isPlayer) {
    addPart(marker, new BoxGeometry(0.5, 0.1, 0.28), accent, 'roof-marker-chevron', 0, 0, 0, true)
  } else {
    for (let index = 0; index < markerCount; index += 1) {
      addPart(
        marker,
        new BoxGeometry(0.2, 0.14, 0.2),
        accent,
        `roof-marker-${index}`,
        (index - (markerCount - 1) / 2) * 0.34,
        0,
        0,
        true,
      )
    }
  }
  return group
}

export function buildSkitter(materials: GameMaterials = createMaterials()): Group {
  const group = new Group()
  group.name = 'skitter'
  group.userData = { role: 'enemy', kind: 'skitter' }
  addPart(group, new SphereGeometry(0.65, 6, 4), materials.enemyDark, 'body', 0, 0.65, 0)
  addPart(group, new BoxGeometry(0.42, 0.28, 0.42), materials.enemyRed, 'core', 0, 0.85, -0.38)
  addPart(group, new BoxGeometry(0.18, 0.5, 0.18), materials.enemyDark, 'leg-front-left', -0.55, 0.25, -0.4)
  addPart(group, new BoxGeometry(0.18, 0.5, 0.18), materials.enemyDark, 'leg-front-right', 0.55, 0.25, -0.4)
  addPart(group, new BoxGeometry(0.18, 0.5, 0.18), materials.enemyDark, 'leg-rear-left', -0.55, 0.25, 0.4)
  addPart(group, new BoxGeometry(0.18, 0.5, 0.18), materials.enemyDark, 'leg-rear-right', 0.55, 0.25, 0.4)
  addPart(group, new ConeGeometry(0.16, 0.5, 5), materials.enemyRed, 'stinger', 0, 1.15, 0.15)
  return group
}

export function buildPerch(materials: GameMaterials = createMaterials()): Group {
  const group = new Group()
  group.name = 'perch'
  group.userData = { role: 'enemy', kind: 'perch' }
  addPart(group, new BoxGeometry(1.1, 0.85, 1.1), materials.enemyDark, 'body', 0, 0, 0)
  addPart(group, new SphereGeometry(0.26, 6, 4), materials.enemyPurple, 'sensor', 0, 0.05, -0.62)
  addPart(group, new BoxGeometry(0.8, 0.16, 0.8), materials.enemyPurple, 'armor-cap', 0, 0.48, 0)
  addPart(group, new CylinderGeometry(0.04, 0.04, 0.8, 5), materials.enemyRed, 'antenna', 0.3, 0.95, 0.2)
  addPart(group, new TorusGeometry(0.32, 0.08, 4, 8), materials.enemyPurple, 'ring', 0, -0.55, 0)
  return group
}

export function buildConstructionWalker(materials: GameMaterials = createMaterials()): Group {
  const group = new Group()
  group.name = 'mini-boss'
  group.userData = { role: 'enemy', kind: 'mini-boss' }
  addPart(group, new BoxGeometry(3.6, 2.2, 3), materials.enemyDark, 'chassis', 0, 2.2, 0, true)
  addPart(group, new BoxGeometry(2.2, 1.5, 2.1), materials.enemyRed, 'cab', 0, 4, -0.35, true)
  addPart(group, new BoxGeometry(2.6, 0.28, 2.5), materials.cityConcrete, 'warning-plate', 0, 3.2, -0.2, true)
  addPart(group, new BoxGeometry(0.9, 2.8, 0.9), materials.enemyDark, 'leg-left', -1.75, 1, 0.5, true)
  addPart(group, new BoxGeometry(0.9, 2.8, 0.9), materials.enemyDark, 'leg-right', 1.75, 1, 0.5, true)
  addPart(group, new BoxGeometry(0.5, 3.2, 0.5), materials.cityConcrete, 'arm-boom', 2.4, 4.2, -0.3, true)
  const ball = addPart(group, new SphereGeometry(1.05, 8, 6), materials.enemyRed, 'wrecking-ball', 3.3, 2.8, -0.9, true)
  ball.rotation.z = 0.3
  addPart(group, new BoxGeometry(1.4, 0.7, 0.4), materials.enemyDark, 'sensor-head', 0, 5.05, -0.5, true)
  addPart(group, new BoxGeometry(0.28, 0.28, 0.28), materials.enemyPurple, 'beacon', 0, 5.6, -0.5, true)
  return group
}

export function buildTowerWalker(materials: GameMaterials = createMaterials()): Group {
  const group = new Group()
  group.name = 'boss'
  group.userData = { role: 'enemy', kind: 'boss' }
  addPart(group, new BoxGeometry(5.5, 8.2, 4.2), materials.cityFacade, 'tower-body', 0, 5.6, 0, true)
  addPart(group, new BoxGeometry(4.2, 2.4, 3.4), materials.cityConcrete, 'tower-undercarriage', 0, 1.5, 0, true)
  addPart(group, new BoxGeometry(4.8, 0.6, 3.8), materials.enemyRed, 'girder-band', 0, 7.2, 0, true)
  addPart(group, new BoxGeometry(2.2, 1.8, 2.1), materials.enemyDark, 'head', 0, 10.4, -0.4, true)
  addPart(group, new SphereGeometry(0.48, 6, 4), materials.enemyPurple, 'eye', 0, 10.4, -1.45, true)
  addPart(group, new BoxGeometry(1.1, 6.2, 1.1), materials.enemyDark, 'leg-left', -2.9, 2.1, 0.8, true)
  addPart(group, new BoxGeometry(1.1, 6.2, 1.1), materials.enemyDark, 'leg-right', 2.9, 2.1, 0.8, true)
  addPart(group, new BoxGeometry(0.45, 0.45, 5), materials.roadAccent, 'crane-arm', 3.4, 8.6, -1.8, true)
  addPart(group, new BoxGeometry(1.1, 1.1, 1.1), materials.cityConcrete, 'crane-weight', 3.4, 8.2, 0.6, true)
  addPart(group, new CylinderGeometry(0.06, 0.06, 2.4, 5), materials.enemyRed, 'crane-cable', 3.4, 7.3, -4, true)
  addPart(group, new SphereGeometry(0.72, 7, 5), materials.enemyRed, 'crane-ball', 3.4, 5.9, -4, true)
  return group
}

export function buildPickup(kind: PickupKind, materials: GameMaterials = createMaterials()): Group {
  const group = new Group()
  group.name = `pickup-${kind}`
  group.userData = { role: 'pickup', kind }
  const colorMaterial = kind === 'rotary' ? materials.pickupRotary : materials.pickupSiege
  addPart(group, new CylinderGeometry(0.85, 0.95, 0.16, 10), materials.enemyDark, 'base', 0, 0.08, 0)
  addPart(group, new CylinderGeometry(0.3, 0.45, 0.3, 6), materials.enemyDark, 'pedestal', 0, 0.3, 0)
  if (kind === 'rotary') {
    addPart(group, new CylinderGeometry(0.4, 0.4, 0.5, 8), colorMaterial, 'icon-rotary', 0, 0.95, 0)
    addPart(group, new BoxGeometry(0.75, 0.16, 0.18), colorMaterial, 'icon-barrel', 0, 1.32, 0)
  } else {
    addPart(group, new ConeGeometry(0.42, 1.15, 6), colorMaterial, 'icon-rocket', 0, 1.02, 0)
    addPart(group, new BoxGeometry(0.7, 0.2, 0.2), colorMaterial, 'icon-fins', 0, 0.55, 0)
  }
  addPart(group, new TorusGeometry(1.05, 0.08, 4, 12), colorMaterial, 'beacon-ring', 0, 0.28, 0)
  return group
}

export function buildProjectile(kind: WeaponId | 'enemy', materials: GameMaterials = createMaterials()): Group {
  const group = new Group()
  group.name = `projectile-${kind}`
  group.userData = { role: 'projectile', kind }
  const material = kind === 'enemy' ? materials.projectileEnemy : materials.projectilePlayer
  if (kind === 'siege-rocket') {
    addPart(group, new ConeGeometry(0.22, 0.9, 6), material, 'rocket-body', 0, 0, 0).rotation.x = Math.PI / 2
  } else if (kind === 'rotary') {
    addPart(group, new BoxGeometry(0.16, 0.16, 0.5), material, 'rotary-shot')
  } else if (kind === 'enemy') {
    addPart(group, new SphereGeometry(0.3, 6, 4), material, 'enemy-shot')
  } else {
    addPart(group, new SphereGeometry(0.18, 5, 4), material, 'cannon-shot')
  }
  return group
}

export function buildHeroBuilding(index: number, materials: GameMaterials = createMaterials()): Group {
  const group = new Group()
  const height = 18 + (index % 3) * 4
  group.name = `hero-building-${index}`
  group.userData = { role: 'hero-building', index, baseHeight: height }
  addPart(group, new BoxGeometry(6, height, 6), materials.buildingFacade, 'body', 0, height / 2, 0, true)
  addPart(group, new BoxGeometry(6.4, 0.5, 6.4), materials.buildingConcrete, 'roof', 0, height + 0.25, 0, true)
  for (let floor = 0; floor < 4; floor += 1) {
    const y = 3 + floor * ((height - 5) / 4)
    addPart(group, new BoxGeometry(6.1, 0.28, 1.4), materials.cityConcrete, `window-band-${floor}`, 0, y, -2.3, true)
    addPart(group, new BoxGeometry(1.4, 0.28, 6.1), materials.cityConcrete, `window-side-${floor}`, 2.3, y, 0, true)
  }
  addPart(group, new BoxGeometry(1.1, 1.5, 1.1), materials.cityConcrete, 'roof-unit', 1.6, height + 1.1, 1.4, true)
  addPart(group, new BoxGeometry(0.8, 0.8, 0.8), materials.buildingConcrete, 'roof-vent', -1.7, height + 0.9, -1.2, true)
  return group
}

export function buildProp(index: number, materials: GameMaterials = createMaterials()): Group {
  const group = new Group()
  group.name = `prop-${index}`
  group.userData = { role: 'prop', index }
  const shape = index % 4
  if (shape === 0) {
    addPart(group, new BoxGeometry(2.4, 0.9, 0.55), materials.roadAccent, 'barrier', 0, 0.45, 0)
    addPart(group, new BoxGeometry(2.5, 0.16, 0.7), materials.cityConcrete, 'barrier-stripe', 0, 0.75, 0)
  } else if (shape === 1) {
    addPart(group, new BoxGeometry(1.3, 1.3, 1.3), materials.prop, 'crate', 0, 0.65, 0)
    addPart(group, new BoxGeometry(1.36, 0.16, 1.36), materials.roadAccent, 'crate-band', 0, 0.65, 0)
  } else if (shape === 2) {
    addPart(group, new BoxGeometry(0.16, 1.9, 0.16), materials.enemyDark, 'sign-post', 0, 0.95, 0)
    addPart(group, new BoxGeometry(1.3, 0.8, 0.12), materials.roadAccent, 'sign-board', 0, 1.9, 0)
  } else {
    addPart(group, new BoxGeometry(2.1, 0.8, 3.8), materials.cityFacade, 'vehicle-body', 0, 0.65, 0)
    addPart(group, new BoxGeometry(1.8, 0.65, 1.9), materials.cityConcrete, 'vehicle-cabin', 0, 1.35, 0.2)
    addPart(group, new BoxGeometry(2.2, 0.3, 0.35), materials.enemyDark, 'vehicle-bumper', 0, 0.35, -1.9)
  }
  return group
}

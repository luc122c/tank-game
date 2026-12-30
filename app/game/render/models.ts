import {
  Box3,
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  Shape,
  Sphere,
  SphereGeometry,
  TorusGeometry,
} from 'three/webgpu'
import type { BufferGeometry, Material, Object3D } from 'three/webgpu'
import type { PickupKind, WeaponId } from '../types'
import { createMaterials } from './materials'
import type { GameMaterials } from './materials'
import type { VehicleTemplate } from './vehicleModel'
import { buildSourcedVehicle } from './vehicleModel'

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

function createTankTrackGeometry(): ExtrudeGeometry {
  // Classic stadium-shaped tank track: flat top/bottom with rounded front and rear ends.
  const halfLength = 1.725
  const radius = 0.31
  const straight = halfLength - radius
  const shape = new Shape()
  shape.moveTo(-straight, -radius)
  shape.lineTo(straight, -radius)
  shape.absarc(straight, 0, radius, -Math.PI / 2, Math.PI / 2, false)
  shape.lineTo(-straight, radius)
  shape.absarc(-straight, 0, radius, Math.PI / 2, Math.PI * 1.5, false)
  const geometry = new ExtrudeGeometry(shape, {
    depth: 0.5,
    bevelEnabled: false,
    curveSegments: 12,
  })
  geometry.translate(0, 0, -0.25)
  geometry.computeVertexNormals()
  return geometry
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

  addPart(group, new BoxGeometry(2.3, 0.72, 3.1), hullMaterial, 'hull', 0, 0.72, 0, true)
  addPart(group, new BoxGeometry(1.95, 0.16, 2.2), hullMaterial, 'upper-deck', 0, 1.08, 0.15, true)
  const glacis = addPart(group, new BoxGeometry(2.12, 0.2, 1.05), hullMaterial, 'glacis-plate', 0, 0.86, -1.3, true)
  glacis.rotation.x = -0.42
  addPart(group, new BoxGeometry(1.8, 0.16, 0.75), materials.enemyDark, 'engine-deck', 0, 1.17, 1.1, true)
  for (const side of [-1, 1] as const) {
    addPart(group, new BoxGeometry(0.6, 0.06, 0.46), materials.enemyDark, `engine-grille-${side < 0 ? 'left' : 'right'}`, side * 0.46, 1.27, 1.1, true)
  }

  for (const side of [-1, 1] as const) {
    const label = side < 0 ? 'left' : 'right'
    const track = addPart(group, createTankTrackGeometry(), materials.track, `track-${label}`, side * 1.32, 0.42, 0, true)
    track.rotation.y = Math.PI / 2
    addPart(group, new BoxGeometry(0.58, 0.12, 2.86), hullMaterial, `fender-${label}`, side * 1.32, 0.82, 0, true)
    for (let index = 0; index < 4; index += 1) {
      const wheel = addPart(
        group,
        new CylinderGeometry(0.19, 0.19, 0.08, 10),
        materials.cityConcrete,
        `road-wheel-${label}-${index}`,
        side * 1.585,
        0.42,
        -1.26 + index * 0.84,
        true,
      )
      wheel.rotation.z = Math.PI / 2
    }
    const exhaust = addPart(group, new CylinderGeometry(0.095, 0.12, 0.48, 8), materials.enemyDark, `exhaust-${label}`, side * 0.76, 1.14, 1.48, true)
    exhaust.rotation.x = Math.PI / 2
    addPart(group, new BoxGeometry(0.28, 0.14, 0.1), accent, `headlight-${label}`, side * 0.72, 0.97, -1.6, true)
    addPart(group, new BoxGeometry(0.18, 0.18, 0.22), materials.enemyDark, `tow-hook-${label}`, side * 0.96, 0.46, -1.6, true)
  }
  addPart(group, new BoxGeometry(0.16, 0.14, 2.2), accent, 'accent-stripe-left', -0.72, 1.14, 0.1, true)
  addPart(group, new BoxGeometry(0.16, 0.14, 2.2), accent, 'accent-stripe-right', 0.72, 1.14, 0.1, true)

  addPart(group, new CylinderGeometry(0.92, 1, 0.16, 12), materials.enemyDark, 'turret-ring', 0, 1.22, 0.18, true)
  const turret = addPart(group, new CylinderGeometry(0.58, 0.78, 0.58, 12), hullMaterial, 'turret', 0, 1.48, 0.18, true)
  turret.rotation.y = Math.PI / 12
  addPart(group, new CylinderGeometry(0.24, 0.26, 0.08, 10), materials.enemyDark, 'turret-hatch', 0.08, 1.82, 0.12, true)
  addPart(group, new CylinderGeometry(0.15, 0.17, 0.12, 8), materials.enemyDark, 'cupola', -0.28, 1.87, 0.02, true)
  addPart(group, new BoxGeometry(0.68, 0.5, 0.45), materials.enemyDark, 'gun-mantlet', 0, 1.52, -0.78, true)
  const barrel = addPart(group, new CylinderGeometry(0.11, 0.16, 2.25, 12), materials.enemyDark, 'barrel', 0, 1.52, -1.7, true)
  barrel.rotation.x = Math.PI / 2
  const muzzle = addPart(group, new CylinderGeometry(0.18, 0.16, 0.32, 12), materials.enemyDark, 'muzzle-brake', 0, 1.52, -2.72, true)
  muzzle.rotation.x = Math.PI / 2
  const barrelBand = addPart(group, new CylinderGeometry(0.17, 0.17, 0.18, 12), accent, 'barrel-band', 0, 1.52, -2.2, true)
  barrelBand.rotation.x = Math.PI / 2
  addPart(group, new BoxGeometry(0.7, 0.32, 0.34), materials.enemyDark, 'turret-stowage', 0, 1.44, 0.92, true)
  for (const side of [-1, 1] as const) {
    const launcher = addPart(group, new BoxGeometry(0.16, 0.18, 0.34), materials.enemyDark, `smoke-launcher-${side < 0 ? 'left' : 'right'}`, side * 0.72, 1.48, -0.1, true)
    launcher.rotation.y = side * 0.3
  }
  const antenna = addPart(group, new CylinderGeometry(0.025, 0.04, 0.9, 6), materials.enemyDark, 'antenna', -0.42, 2.25, 0.45, true)
  antenna.rotation.z = -0.08

  const marker = new Group()
  marker.name = 'roof-marker'
  marker.position.set(0, 1.94, 0.35)
  group.add(marker)
  if (isPlayer) {
    addPart(marker, new BoxGeometry(0.5, 0.1, 0.28), accent, 'roof-marker-chevron', 0, 0, 0, true)
  } else {
    for (let index = 0; index < markerCount; index += 1) {
      addPart(
        marker,
        new BoxGeometry(0.22, 0.14, 0.22),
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

export function buildSkitter(materials: GameMaterials = createMaterials(), volatile = false): Group {
  const group = new Group()
  group.name = 'skitter'
  group.userData = { role: 'enemy', kind: 'skitter', volatile }
  const accent = volatile ? materials.enemyRed : materials.enemyPurple

  const body = addPart(group, new SphereGeometry(0.66, 12, 8), materials.enemyDark, 'body', 0, 0.64, 0)
  body.scale.set(1.1, 0.72, 1.3)
  const carapace = addPart(group, new SphereGeometry(0.54, 12, 7), accent, 'carapace', 0, 0.86, 0.08)
  carapace.scale.set(1.06, 0.52, 1.16)
  addPart(group, new TorusGeometry(0.26, 0.055, 6, 16), materials.enemyDark, 'eye-socket', 0, 0.66, -0.66)
  const eye = addPart(group, new SphereGeometry(0.2, 10, 8), materials.enemyRed, 'eye', 0, 0.66, -0.7)
  eye.scale.set(1, 1, 0.62)

  const legs: [string, number, number, number, number][] = [
    ['front-left', -0.56, -0.4, 0.64, 0],
    ['front-right', 0.56, -0.4, -0.64, Math.PI],
    ['mid-left', -0.7, 0.02, 0.58, Math.PI],
    ['mid-right', 0.7, 0.02, -0.58, 0],
    ['rear-left', -0.56, 0.44, 0.64, 0],
    ['rear-right', 0.56, 0.44, -0.64, Math.PI],
  ]
  for (const [name, x, z, tilt, phase] of legs) {
    const leg = addPart(group, new CylinderGeometry(0.075, 0.15, 0.72, 6), materials.enemyDark, `leg-${name}`, x, 0.32, z)
    leg.rotation.z = tilt
    leg.userData.walkerLeg = true
    leg.userData.walkBaseTilt = tilt
    leg.userData.walkPhase = phase
  }

  const tail = addPart(group, new ConeGeometry(0.17, 0.66, 8), accent, 'tail', 0, 0.98, 0.62)
  tail.rotation.x = 1.05
  return group
}

export function buildPerch(materials: GameMaterials = createMaterials(), volatile = false): Group {
  const group = new Group()
  group.name = 'perch'
  group.userData = { role: 'enemy', kind: 'perch', volatile }
  const accent = volatile ? materials.enemyRed : materials.enemyPurple

  // Hovering sentry drone: saucer body, glowing eye, purple guard ring and down-thruster.
  const body = addPart(group, new SphereGeometry(0.72, 12, 8), materials.enemyDark, 'body', 0, 0, 0)
  body.scale.set(1.28, 0.64, 1.28)
  addPart(group, new CylinderGeometry(0.4, 0.62, 0.2, 10), accent, 'armor-cap', 0, 0.36, 0)
  const topRim = addPart(group, new TorusGeometry(0.43, 0.055, 6, 18), materials.enemyDark, 'top-rim', 0, 0.49, 0)
  topRim.rotation.x = Math.PI / 2

  addPart(group, new TorusGeometry(0.27, 0.06, 6, 16), materials.enemyDark, 'eye-socket', 0, 0.02, -0.86)
  const eye = addPart(group, new SphereGeometry(0.21, 10, 8), materials.enemyRed, 'eye', 0, 0.02, -0.92)
  eye.scale.set(1, 1, 0.62)

  const guardRing = addPart(group, new TorusGeometry(0.84, 0.085, 8, 24), accent, 'guard-ring', 0, -0.02, 0)
  guardRing.rotation.x = Math.PI / 2

  for (const side of [-1, 1] as const) {
    const fin = addPart(group, new BoxGeometry(0.12, 0.36, 0.64), accent, `fin-${side < 0 ? 'left' : 'right'}`, side * 0.9, 0.08, 0.06)
    fin.rotation.z = side * -0.22
    fin.rotation.y = side * 0.18
  }

  addPart(group, new CylinderGeometry(0.38, 0.54, 0.34, 10), materials.enemyDark, 'thruster', 0, -0.48, 0)
  addPart(group, new CylinderGeometry(0.23, 0.34, 0.08, 10), accent, 'thruster-glow', 0, -0.69, 0)
  addPart(group, new CylinderGeometry(0.035, 0.05, 0.78, 6), materials.enemyDark, 'antenna', 0.22, 0.84, 0.18)
  addPart(group, new SphereGeometry(0.075, 8, 6), materials.enemyRed, 'antenna-tip', 0.22, 1.26, 0.18)
  return group
}

export function buildConstructionWalker(materials: GameMaterials = createMaterials()): Group {
  const group = new Group()
  group.name = 'mini-boss'
  group.userData = { role: 'enemy', kind: 'mini-boss' }

  addPart(group, new BoxGeometry(3.3, 0.7, 2.4), materials.cityConcrete, 'undercarriage', 0, 1.25, 0, true)
  addPart(group, new BoxGeometry(3.6, 1.9, 2.8), materials.enemyDark, 'chassis', 0, 2.35, 0, true)
  addPart(group, new BoxGeometry(3.72, 0.16, 2.92), materials.enemyRed, 'chassis-trim', 0, 1.55, 0, true)
  addPart(group, new BoxGeometry(2.7, 0.32, 2.3), materials.cityConcrete, 'warning-plate', 0, 3.25, -0.2, true)
  for (const side of [-1, 1] as const) {
    const label = side < 0 ? 'left' : 'right'
    addPart(group, new BoxGeometry(0.95, 0.42, 1.5), materials.cityConcrete, `foot-${label}`, side * 1.75, 0.21, 0.35, true)
    addPart(group, new CylinderGeometry(0.42, 0.55, 2.35, 10), materials.enemyDark, `leg-${label}`, side * 1.75, 1.38, 0.45, true)
    addPart(group, new SphereGeometry(0.5, 10, 7), materials.enemyDark, `hip-${label}`, side * 1.75, 2.62, 0.45, true)
    addPart(group, new CylinderGeometry(0.16, 0.2, 1.15, 8), materials.enemyDark, `exhaust-${label}`, side * 1.05, 3.55, 1.15, true)
  }
  for (let index = -1; index <= 1; index += 1) {
    addPart(group, new BoxGeometry(0.52, 0.2, 0.1), materials.roadAccent, `warning-stripe-${index}`, index * 0.75, 3.25, -1.37, true)
  }

  addPart(group, new BoxGeometry(2.1, 1.35, 1.9), materials.enemyRed, 'cab', 0, 4.05, -0.35, true)
  addPart(group, new BoxGeometry(2.35, 0.18, 2.15), materials.enemyDark, 'cab-roof', 0, 4.82, -0.35, true)
  addPart(group, new BoxGeometry(1.5, 0.5, 0.1), materials.cityConcrete, 'windshield', 0, 4.2, -1.31, true)

  addPart(group, new BoxGeometry(0.5, 3.0, 0.5), materials.cityConcrete, 'arm-boom', 2.35, 4.1, -0.3, true)
  addPart(group, new BoxGeometry(2.0, 0.36, 0.4), materials.cityConcrete, 'arm-jib', 3.25, 5.65, -0.55, true)
  addPart(group, new CylinderGeometry(0.055, 0.055, 1.85, 8), materials.enemyRed, 'crane-cable', 4.1, 4.75, -0.55, true)
  const ball = addPart(group, new SphereGeometry(0.95, 12, 8), materials.enemyRed, 'wrecking-ball', 4.1, 3.35, -0.55, true)
  ball.rotation.z = 0.3

  addPart(group, new BoxGeometry(1.5, 0.72, 0.45), materials.enemyDark, 'sensor-head', 0, 5.35, -0.42, true)
  addPart(group, new SphereGeometry(0.25, 10, 8), materials.enemyPurple, 'sensor-eye', 0, 5.35, -0.69, true)
  addPart(group, new CylinderGeometry(0.08, 0.1, 0.38, 6), materials.enemyDark, 'beacon-stem', 0, 5.86, -0.42, true)
  addPart(group, new SphereGeometry(0.24, 10, 8), materials.enemyPurple, 'beacon', 0, 6.18, -0.42, true)
  return group
}

export function buildGantryWalker(materials: GameMaterials = createMaterials()): Group {
  const group = new Group()
  group.name = 'boss'
  group.userData = { role: 'enemy', kind: 'boss' }

  // Open structural frame: an exposed reactor core held inside cross-braced ribs.
  addPart(group, new CylinderGeometry(1.35, 1.65, 3.2, 10), materials.enemyDark, 'reactor-core', 0, 4.2, 0, true)
  addPart(group, new CylinderGeometry(0.78, 0.95, 0.7, 10), materials.enemyRed, 'reactor-collar', 0, 2.65, 0, true)
  addPart(group, new CylinderGeometry(0.72, 0.9, 0.75, 10), materials.roadAccent, 'reactor-cap', 0, 5.85, 0, true)
  const reactorOrb = addPart(group, new SphereGeometry(0.62, 12, 8), materials.enemyPurple, 'reactor-orb', 0, 6.55, 0, true)
  reactorOrb.scale.set(1, 1.1, 1)
  addPart(group, new TorusGeometry(0.86, 0.12, 6, 18), materials.enemyRed, 'reactor-ring', 0, 6.55, 0, true)

  for (const sideX of [-1, 1] as const) {
    for (const sideZ of [-1, 1] as const) {
      const corner = `${sideX < 0 ? 'w' : 'e'}-${sideZ < 0 ? 'n' : 's'}`
      addPart(group, new BoxGeometry(0.34, 5.9, 0.34), materials.enemyDark, `truss-rib-${corner}`, sideX * 2.35, 5.55, sideZ * 1.65, true)
      addPart(group, new BoxGeometry(0.46, 0.55, 0.46), materials.enemyRed, `truss-clamp-${corner}`, sideX * 2.35, 3.05, sideZ * 1.65, true)
      addPart(group, new BoxGeometry(0.46, 0.55, 0.46), materials.enemyRed, `truss-clamp-top-${corner}`, sideX * 2.35, 8.35, sideZ * 1.65, true)
    }
  }
  for (const sideZ of [-1, 1] as const) {
    const label = sideZ < 0 ? 'front' : 'back'
    addPart(group, new BoxGeometry(4.6, 0.28, 0.28), materials.enemyDark, `gantry-top-${label}`, 0, 8.4, sideZ * 1.65, true)
    addPart(group, new BoxGeometry(4.6, 0.28, 0.28), materials.enemyDark, `gantry-bottom-${label}`, 0, 3.1, sideZ * 1.65, true)
    const braceA = addPart(group, new BoxGeometry(5.0, 0.2, 0.2), materials.enemyDark, `truss-brace-${label}-a`, 0, 5.75, sideZ * 1.65, true)
    braceA.rotation.z = 0.72
    const braceB = addPart(group, new BoxGeometry(5.0, 0.2, 0.2), materials.enemyDark, `truss-brace-${label}-b`, 0, 5.75, sideZ * 1.65, true)
    braceB.rotation.z = -0.72
  }
  for (const sideX of [-1, 1] as const) {
    const label = sideX < 0 ? 'left' : 'right'
    addPart(group, new BoxGeometry(0.28, 0.28, 3.4), materials.enemyDark, `gantry-top-${label}`, sideX * 2.35, 8.4, 0, true)
    const sideBraceA = addPart(group, new BoxGeometry(0.2, 0.2, 3.8), materials.enemyRed, `truss-side-brace-${label}-a`, sideX * 2.35, 5.35, 0, true)
    sideBraceA.rotation.x = 0.72
    const sideBraceB = addPart(group, new BoxGeometry(0.2, 0.2, 3.8), materials.enemyRed, `truss-side-brace-${label}-b`, sideX * 2.35, 5.35, 0, true)
    sideBraceB.rotation.x = -0.72
  }

  addPart(group, new CylinderGeometry(0.25, 0.32, 2.1, 8), materials.enemyDark, 'neck-stalk', 0, 9.45, -0.35, true)
  addPart(group, new BoxGeometry(2.15, 1.25, 1.7), materials.enemyDark, 'head', 0, 10.75, -0.45, true)
  addPart(group, new BoxGeometry(2.35, 0.2, 1.9), materials.enemyRed, 'head-brow', 0, 11.4, -0.45, true)
  addPart(group, new TorusGeometry(0.56, 0.1, 6, 18), materials.enemyRed, 'eye-socket', 0, 10.75, -1.34, true)
  const eye = addPart(group, new SphereGeometry(0.48, 12, 8), materials.enemyPurple, 'eye', 0, 10.75, -1.4, true)
  eye.scale.set(1, 1, 0.62)

  for (const side of [-1, 1] as const) {
    const label = side < 0 ? 'left' : 'right'
    addPart(group, new BoxGeometry(1.0, 2.4, 1.1), materials.enemyDark, `leg-upper-${label}`, side * 2.9, 3.3, 0.8, true)
    const knee = addPart(group, new CylinderGeometry(0.62, 0.62, 1.1, 10), materials.enemyDark, `knee-${label}`, side * 2.9, 2.15, 0.85, true)
    knee.rotation.x = Math.PI / 2
    addPart(group, new BoxGeometry(0.9, 2.0, 1.0), materials.enemyDark, `leg-lower-${label}`, side * 2.9, 1.05, 0.85, true)
    addPart(group, new BoxGeometry(1.35, 0.42, 1.75), materials.enemyDark, `foot-${label}`, side * 2.9, 0.21, 0.7, true)
    addPart(group, new BoxGeometry(0.5, 0.3, 0.85), materials.enemyRed, `foot-toe-${label}`, side * 2.9, 0.24, -0.3, true)
  }

  addPart(group, new BoxGeometry(0.45, 0.45, 5.2), materials.roadAccent, 'crane-arm', 3.4, 8.6, -1.8, true)
  addPart(group, new BoxGeometry(0.32, 2.0, 0.32), materials.enemyDark, 'crane-brace', 3.4, 7.65, -0.35, true)
  addPart(group, new BoxGeometry(1.2, 1.2, 1.2), materials.enemyDark, 'crane-weight', 3.4, 8.2, 0.75, true)
  addPart(group, new CylinderGeometry(0.06, 0.06, 2.4, 8), materials.enemyRed, 'crane-cable', 3.4, 7.3, -4, true)
  addPart(group, new SphereGeometry(0.86, 12, 8), materials.enemyRed, 'crane-ball', 3.4, 5.75, -4, true)

  addPart(group, new CylinderGeometry(0.06, 0.08, 0.8, 6), materials.enemyDark, 'beacon-stem-left', -2.35, 8.85, -1.0, true)
  addPart(group, new CylinderGeometry(0.06, 0.08, 0.8, 6), materials.enemyDark, 'beacon-stem-right', 2.35, 8.85, -1.0, true)
  addPart(group, new SphereGeometry(0.22, 8, 6), materials.enemyRed, 'beacon-left', -2.35, 9.35, -1.0, true)
  addPart(group, new SphereGeometry(0.22, 8, 6), materials.enemyRed, 'beacon-right', 2.35, 9.35, -1.0, true)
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
    addPart(group, new CylinderGeometry(0.3, 0.42, 0.28, 8), materials.enemyDark, 'gun-mount', -0.32, 0.62, 0)
    const gun = new Group()
    gun.name = 'rotary-gun'
    gun.position.set(-0.32, 1.02, 0)
    gun.rotation.y = -0.35
    group.add(gun)

    addPart(gun, new BoxGeometry(0.62, 0.42, 0.44), materials.enemyDark, 'receiver', 0, 0, 0)
    addPart(gun, new BoxGeometry(0.24, 0.26, 0.48), colorMaterial, 'receiver-plate', 0.06, 0.02, 0)
    const motor = addPart(gun, new CylinderGeometry(0.26, 0.26, 0.18, 10), materials.enemyDark, 'motor', -0.4, 0, 0)
    motor.rotation.z = Math.PI / 2
    const axle = addPart(gun, new CylinderGeometry(0.04, 0.04, 0.5, 6), materials.enemyDark, 'barrel-axle', 0.64, 0, 0)
    axle.rotation.z = Math.PI / 2
    for (let index = 0; index < 6; index += 1) {
      const angle = (index / 6) * Math.PI * 2
      const barrel = addPart(
        gun,
        new CylinderGeometry(0.065, 0.065, 1.0, 7),
        colorMaterial,
        `barrel-${index}`,
        0.64,
        Math.cos(angle) * 0.145,
        Math.sin(angle) * 0.145,
      )
      barrel.rotation.z = Math.PI / 2
    }
    for (const [name, x] of [['rear', 0.32], ['front', 0.94]] as const) {
      const clamp = addPart(gun, new TorusGeometry(0.27, 0.045, 6, 14), materials.enemyDark, `barrel-clamp-${name}`, x, 0, 0)
      clamp.rotation.y = Math.PI / 2
    }
    addPart(gun, new BoxGeometry(0.38, 0.3, 0.42), materials.enemyDark, 'ammo-drum', -0.16, -0.32, 0)
    addPart(gun, new BoxGeometry(0.42, 0.08, 0.46), colorMaterial, 'ammo-drum-band', -0.16, -0.15, 0)
    addPart(gun, new BoxGeometry(0.26, 0.08, 0.22), materials.enemyDark, 'carry-handle', -0.05, 0.26, 0)
  } else {
    addPart(group, new CylinderGeometry(0.22, 0.28, 0.2, 10), materials.enemyDark, 'rocket-nozzle', 0, 0.55, 0)
    addPart(group, new CylinderGeometry(0.3, 0.34, 0.92, 12), colorMaterial, 'rocket-body', 0, 1.1, 0)
    addPart(group, new CylinderGeometry(0.315, 0.345, 0.14, 12), materials.playerAccent, 'rocket-band', 0, 1.28, 0)
    addPart(group, new ConeGeometry(0.31, 0.48, 12), materials.playerAccent, 'rocket-nose', 0, 1.8, 0)
    for (let index = 0; index < 4; index += 1) {
      const angle = (index / 4) * Math.PI * 2
      const fin = addPart(
        group,
        new BoxGeometry(0.46, 0.44, 0.07),
        materials.enemyDark,
        `rocket-fin-${index}`,
        Math.cos(angle) * 0.31,
        0.86,
        Math.sin(angle) * 0.31,
      )
      fin.rotation.y = -angle
    }
  }

  // Transparent energy bubble that encloses the whole pickup without clipping through it.
  const bounds = new Box3().setFromObject(group)
  const sphere = bounds.getBoundingSphere(new Sphere())
  const shellRadius = Math.max(0.9, sphere.radius * 1.08)
  const shell = addPart(
    group,
    new SphereGeometry(shellRadius, 18, 12),
    materials.pickupShell,
    'pickup-shell',
    sphere.center.x,
    sphere.center.y,
    sphere.center.z,
  )
  shell.renderOrder = 3
  return group
}

export function buildProjectile(kind: WeaponId | 'enemy', materials: GameMaterials = createMaterials()): Group {
  const group = new Group()
  group.name = `projectile-${kind}`
  group.userData = { role: 'projectile', kind }
  const material = kind === 'enemy' ? materials.projectileEnemy : materials.projectilePlayer
  if (kind === 'siege-rocket') {
    // Model forward is -Z; point the cone nose along the projectile heading.
    addPart(group, new ConeGeometry(0.22, 0.9, 6), material, 'rocket-body', 0, 0, 0).rotation.x = -Math.PI / 2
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
  // Embed the roof slightly into the body and keep panel outer faces off the facade planes
  // so overlapping faces never produce z-fighting.
  addPart(group, new BoxGeometry(6.4, 0.54, 6.4), materials.buildingConcrete, 'roof', 0, height + 0.23, 0, true)
  for (let floor = 0; floor < 4; floor += 1) {
    const y = 3 + floor * ((height - 5) / 4)
    addPart(group, new BoxGeometry(5.7, 0.28, 0.12), materials.cityConcrete, `window-band-${floor}`, 0, y, -3.04, true)
    addPart(group, new BoxGeometry(0.12, 0.28, 5.7), materials.cityConcrete, `window-side-${floor}`, 3.04, y, 0, true)
  }
  addPart(group, new BoxGeometry(1.1, 1.5, 1.1), materials.cityConcrete, 'roof-unit', 1.6, height + 1.1, 1.4, true)
  addPart(group, new BoxGeometry(0.8, 0.8, 0.8), materials.buildingConcrete, 'roof-vent', -1.7, height + 0.88, -1.2, true)
  return group
}

export function buildProp(index: number, materials: GameMaterials = createMaterials(), vehicleTemplate: VehicleTemplate | null = null): Group {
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
    if (vehicleTemplate) {
      group.add(buildSourcedVehicle(vehicleTemplate, materials))
    } else {
      addPart(group, new BoxGeometry(2.1, 0.8, 3.8), materials.cityFacade, 'vehicle-body', 0, 0.65, 0)
      addPart(group, new BoxGeometry(1.8, 0.65, 1.9), materials.cityConcrete, 'vehicle-cabin', 0, 1.35, 0.2)
      addPart(group, new BoxGeometry(2.2, 0.3, 0.35), materials.enemyDark, 'vehicle-bumper', 0, 0.35, -1.9)
    }
  }
  return group
}

import {
  Box3,
  BoxGeometry,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Matrix4,
  Mesh,
  TorusGeometry,
  Vector3,
} from 'three/webgpu'
import type { Material, Object3D } from 'three/webgpu'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { EnemySnapshot, TankSnapshot, WeaponId } from '../types'
import type { GameMaterials } from './materials'

export const TANK_MODEL_URL = '/models/quaternius-tank.glb'

const TANK_MODEL_SCALE = 0.3
const MAX_PITCH_UP = 0.75
const MAX_PITCH_DOWN = -0.22

type TankMaterialRole = 'hull' | 'accent' | 'dark' | 'detail' | 'wheel'

type TemplatePart = {
  geometry: BufferGeometry
  materialRole: TankMaterialRole
}

export type TankTemplate = {
  body: TemplatePart[]
  tracks: TemplatePart[]
  turret: TemplatePart[]
  cannon: TemplatePart[]
  turretPivot: Vector3
  gunPivot: Vector3
  turretTopY: number
}

const MATERIAL_ROLES: Record<string, TankMaterialRole> = {
  Main: 'hull',
  Main_Light: 'accent',
  Main_Dark: 'dark',
  Main_Details: 'detail',
  Wheels: 'wheel',
}

function roleForMaterial(material: Material): TankMaterialRole {
  const name = typeof material.name === 'string' ? material.name : ''
  return MATERIAL_ROLES[name] ?? 'hull'
}

function collectMeshes(root: Object3D | undefined): Mesh[] {
  if (!root) return []
  const meshes: Mesh[] = []
  root.traverse((child) => {
    const mesh = child as Mesh
    if (mesh.isMesh && mesh.geometry) meshes.push(mesh)
  })
  return meshes
}

function disposeSourceScene(scene: Object3D): void {
  const geometries = new Set<BufferGeometry>()
  const materials = new Set<Material>()
  scene.traverse((child) => {
    const mesh = child as Mesh
    if (!mesh.isMesh) return
    if (mesh.geometry) geometries.add(mesh.geometry)
    if (Array.isArray(mesh.material)) {
      for (const material of mesh.material) if (material) materials.add(material)
    } else if (mesh.material) {
      materials.add(mesh.material)
    }
  })
  for (const geometry of geometries) geometry.dispose()
  for (const material of materials) material.dispose()
}

function canonicalMatrix(centerX: number, minY: number, centerZ: number): Matrix4 {
  return new Matrix4()
    .makeScale(TANK_MODEL_SCALE, TANK_MODEL_SCALE, TANK_MODEL_SCALE)
    .multiply(new Matrix4().makeRotationY(-Math.PI / 2))
    .multiply(new Matrix4().makeTranslation(-centerX, -minY, -centerZ))
}

function canonicalGeometry(mesh: Mesh, canonical: Matrix4, pivot?: Vector3): BufferGeometry {
  const transform = new Matrix4().copy(canonical).multiply(mesh.matrixWorld)
  const geometry = mesh.geometry.clone().applyMatrix4(transform)
  if (pivot) geometry.translate(-pivot.x, -pivot.y, -pivot.z)
  return geometry
}

export function createTankTemplate(scene: Object3D): TankTemplate {
  scene.updateMatrixWorld(true)
  const bodyRoot = scene.getObjectByName('Tank_body')
  const turretRoot = scene.getObjectByName('Tank_Turret')
  const gunRoot = scene.getObjectByName('Tank_Gun')
  const trackLeft = scene.getObjectByName('TrackMeshL')
  const trackRight = scene.getObjectByName('TrackMeshR')
  const bodyMeshes = collectMeshes(bodyRoot)
  const trackMeshes = [...collectMeshes(trackLeft), ...collectMeshes(trackRight)]
  const turretMeshes = collectMeshes(turretRoot)
  const gunMeshes = collectMeshes(gunRoot)
  if (bodyMeshes.length === 0 || trackMeshes.length === 0 || turretMeshes.length === 0 || gunMeshes.length === 0) {
    throw new Error('Tank model is missing one of its body, track, turret or gun meshes')
  }

  const bounds = new Box3()
  for (const mesh of [...bodyMeshes, ...trackMeshes]) bounds.expandByObject(mesh)
  const center = bounds.getCenter(new Vector3())
  const canonical = canonicalMatrix(center.x, bounds.min.y, center.z)

  const turretPivot = (turretRoot as Mesh).getWorldPosition(new Vector3()).applyMatrix4(canonical)
  const gunPivot = (gunRoot as Mesh).getWorldPosition(new Vector3()).applyMatrix4(canonical)

  const body: TemplatePart[] = bodyMeshes.map((mesh) => ({
    geometry: canonicalGeometry(mesh, canonical),
    materialRole: roleForMaterial(mesh.material as Material),
  }))
  const tracks: TemplatePart[] = trackMeshes.map((mesh) => ({
    geometry: canonicalGeometry(mesh, canonical),
    materialRole: roleForMaterial(mesh.material as Material),
  }))
  const turret: TemplatePart[] = turretMeshes.map((mesh) => ({
    geometry: canonicalGeometry(mesh, canonical, turretPivot),
    materialRole: roleForMaterial(mesh.material as Material),
  }))
  const cannon: TemplatePart[] = gunMeshes.map((mesh) => ({
    geometry: canonicalGeometry(mesh, canonical, gunPivot),
    materialRole: roleForMaterial(mesh.material as Material),
  }))

  // Roof marker sits on the turret roof near the pivot, not on top of thin antennas.
  let turretTopY = -Infinity
  for (const part of turret) {
    const positions = part.geometry.getAttribute('position')
    if (!positions) continue
    for (let index = 0; index < positions.count; index += 1) {
      const x = positions.getX(index)
      const z = positions.getZ(index)
      if (Math.abs(x) <= 0.4 && Math.abs(z) <= 0.5) {
        turretTopY = Math.max(turretTopY, positions.getY(index))
      }
    }
  }
  if (!Number.isFinite(turretTopY)) turretTopY = 0.3

  disposeSourceScene(scene)
  return { body, tracks, turret, cannon, turretPivot, gunPivot, turretTopY }
}

export async function parseTankGlb(buffer: ArrayBuffer): Promise<TankTemplate> {
  const gltf = await new GLTFLoader().parseAsync(buffer, '')
  return createTankTemplate(gltf.scene)
}

export async function loadTankTemplate(onProgress?: (fraction: number) => void): Promise<TankTemplate> {
  const loader = new GLTFLoader()
  const gltf = await loader.loadAsync(TANK_MODEL_URL, (event) => {
    if (onProgress && event.total) onProgress(Math.min(1, event.loaded / event.total))
  })
  return createTankTemplate(gltf.scene)
}

export function disposeTankTemplate(template: TankTemplate | null): void {
  if (!template) return
  for (const part of [...template.body, ...template.tracks, ...template.turret, ...template.cannon]) {
    part.geometry.dispose()
  }
}

function materialForRole(
  role: TankMaterialRole,
  variant: 'player' | 'ally',
  allyIndex: 0 | 1 | 2,
  materials: GameMaterials,
): Material {
  const isPlayer = variant === 'player'
  const accent = isPlayer
    ? materials.playerAccent
    : (materials.allyAccents[allyIndex] ?? materials.allyAccents[0]!)
  switch (role) {
    case 'hull':
      return isPlayer ? materials.playerHull : materials.allyHull
    case 'accent':
      return accent
    case 'dark':
      return materials.enemyDark
    case 'detail':
      return materials.track
    case 'wheel':
      return materials.cityConcrete
  }
}

function addMesh(
  parent: Object3D,
  geometry: BufferGeometry,
  material: Material,
  name: string,
  castShadow = true,
): Mesh {
  const mesh = new Mesh(geometry, material)
  mesh.name = name
  mesh.castShadow = castShadow
  mesh.receiveShadow = false
  parent.add(mesh)
  return mesh
}

function addTemplateParts(
  parent: Object3D,
  parts: TemplatePart[],
  variant: 'player' | 'ally',
  allyIndex: 0 | 1 | 2,
  materials: GameMaterials,
  prefix: string,
): void {
  parts.forEach((part, index) => {
    addMesh(parent, part.geometry.clone(), materialForRole(part.materialRole, variant, allyIndex, materials), `${prefix}-${index}`)
  })
}

function buildRotaryGun(materials: GameMaterials, accent: Material): Group {
  const group = new Group()
  group.name = 'weapon-rotary'
  addMesh(group, new BoxGeometry(0.34, 0.28, 0.44), materials.enemyDark, 'rotary-housing')
  const motor = addMesh(group, new CylinderGeometry(0.12, 0.12, 0.12, 10), materials.enemyDark, 'rotary-motor')
  motor.rotation.x = Math.PI / 2
  motor.position.z = 0.12
  const axle = addMesh(group, new CylinderGeometry(0.045, 0.045, 1.5, 6), materials.enemyDark, 'rotary-axle')
  axle.rotation.x = Math.PI / 2
  axle.position.z = -0.9
  for (let index = 0; index < 6; index += 1) {
    const angle = (index / 6) * Math.PI * 2
    const barrel = addMesh(
      group,
      new CylinderGeometry(0.036, 0.036, 1.45, 6),
      materials.pickupRotary,
      `rotary-barrel-${index}`,
    )
    barrel.rotation.x = Math.PI / 2
    barrel.position.set(Math.cos(angle) * 0.085, Math.sin(angle) * 0.085, -0.95)
  }
  for (const z of [-0.45, -1.25]) {
    const clamp = addMesh(group, new TorusGeometry(0.12, 0.024, 6, 12), materials.enemyDark, `rotary-clamp-${z}`)
    clamp.position.z = z
  }
  addMesh(group, new BoxGeometry(0.4, 0.12, 0.16), accent, 'rotary-accent')
  return group
}

function buildSiegeLauncher(materials: GameMaterials, accent: Material): Group {
  const group = new Group()
  group.name = 'weapon-siege-rocket'
  addMesh(group, new BoxGeometry(0.46, 0.28, 0.42), materials.enemyDark, 'siege-mount')
  const tube = addMesh(group, new CylinderGeometry(0.13, 0.15, 1.35, 12), materials.pickupSiege, 'siege-tube')
  tube.rotation.x = Math.PI / 2
  tube.position.z = -0.92
  const muzzle = addMesh(group, new TorusGeometry(0.145, 0.035, 6, 14), materials.enemyDark, 'siege-muzzle')
  muzzle.position.z = -1.6
  const nose = addMesh(group, new ConeGeometry(0.115, 0.34, 10), materials.playerAccent, 'siege-rocket-nose')
  nose.rotation.x = -Math.PI / 2
  nose.position.z = -1.82
  for (const side of [-1, 1] as const) {
    const rail = addMesh(group, new BoxGeometry(0.05, 0.05, 1.05), materials.enemyDark, `siege-rail-${side}`)
    rail.position.set(side * 0.18, 0.12, -0.95)
  }
  addMesh(group, new BoxGeometry(0.48, 0.08, 0.18), accent, 'siege-accent')
  return group
}

export function buildSourcedTank(
  template: TankTemplate,
  variant: 'player' | 'ally',
  allyIndex: 0 | 1 | 2,
  materials: GameMaterials,
): Group {
  const group = new Group()
  const isPlayer = variant === 'player'
  const accent = isPlayer
    ? materials.playerAccent
    : (materials.allyAccents[allyIndex] ?? materials.allyAccents[0]!)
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
    sourced: true,
  }

  addTemplateParts(group, template.body, variant, allyIndex, materials, 'body')
  addTemplateParts(group, template.tracks, variant, allyIndex, materials, 'track')

  const turretPivot = new Group()
  turretPivot.name = 'turret-pivot'
  turretPivot.position.copy(template.turretPivot)
  group.add(turretPivot)
  addTemplateParts(turretPivot, template.turret, variant, allyIndex, materials, 'turret')

  const marker = new Group()
  marker.name = 'roof-marker'
  marker.position.set(0, template.turretTopY + 0.04, 0.06)
  turretPivot.add(marker)
  if (isPlayer) {
    addMesh(marker, new BoxGeometry(0.34, 0.07, 0.2), accent, 'roof-marker-chevron')
  } else {
    for (let index = 0; index < markerCount; index += 1) {
      addMesh(
        marker,
        new BoxGeometry(0.15, 0.09, 0.15),
        accent,
        `roof-marker-${index}`,
      ).position.x = (index - (markerCount - 1) / 2) * 0.3
    }
  }

  const gunPivot = new Group()
  gunPivot.name = 'gun-pivot'
  gunPivot.position.copy(template.gunPivot).sub(template.turretPivot)
  turretPivot.add(gunPivot)

  const cannon = new Group()
  cannon.name = 'weapon-cannon'
  gunPivot.add(cannon)
  addTemplateParts(cannon, template.cannon, variant, allyIndex, materials, 'cannon')

  const rotary = buildRotaryGun(materials, accent)
  rotary.visible = false
  gunPivot.add(rotary)

  const siege = buildSiegeLauncher(materials, accent)
  siege.visible = false
  gunPivot.add(siege)

  return group
}

export function setTankWeapon(tank: Object3D, weapon: WeaponId): void {
  for (const kind of ['cannon', 'rotary', 'siege-rocket'] as const) {
    const part = tank.getObjectByName(`weapon-${kind}`)
    if (part) part.visible = kind === weapon
  }
}

export function setTankAim(tank: Object3D, yawRight: number, pitchUp: number): void {
  const turret = tank.getObjectByName('turret-pivot')
  const gun = tank.getObjectByName('gun-pivot')
  if (turret) turret.rotation.y = -yawRight
  if (gun) gun.rotation.x = Math.max(MAX_PITCH_DOWN, Math.min(MAX_PITCH_UP, pitchUp))
}

export function computeTankAim(
  tank: Pick<TankSnapshot, 'x' | 'z' | 'heading'>,
  target: Pick<EnemySnapshot, 'x' | 'z' | 'aimHeight'> | undefined,
  gunHeight = 1.2,
): { yawRight: number; pitchUp: number } {
  if (!target) return { yawRight: 0, pitchUp: 0 }
  const dx = target.x - tank.x
  const dz = target.z - tank.z
  const horizontal = Math.hypot(dx, dz)
  let yawRight = Math.atan2(dx, -dz) - tank.heading
  yawRight = Math.atan2(Math.sin(yawRight), Math.cos(yawRight))
  const pitchUp = horizontal > 0.001 ? Math.atan2(target.aimHeight - gunHeight, horizontal) : 0
  return {
    yawRight,
    pitchUp: Math.max(MAX_PITCH_DOWN, Math.min(MAX_PITCH_UP, pitchUp)),
  }
}

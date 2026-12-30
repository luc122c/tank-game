import {
  Box3,
  Group,
  Matrix4,
  Mesh,
  Vector3,
} from 'three/webgpu'
import type { BufferGeometry, Material, Object3D } from 'three/webgpu'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { GameMaterials } from './materials'

export const VEHICLE_MODEL_URL = '/models/quaternius-simple-car.glb'

export type VehicleTemplate = {
  body: BufferGeometry[]
  wheels: BufferGeometry[]
}

function collectMeshes(root: Object3D): Mesh[] {
  const meshes: Mesh[] = []
  root.traverse((child) => {
    const mesh = child as Mesh
    if (mesh.isMesh && mesh.geometry) meshes.push(mesh)
  })
  return meshes
}

export function createVehicleTemplate(scene: Object3D): VehicleTemplate {
  scene.updateMatrixWorld(true)
  const meshes = collectMeshes(scene)
  const body = meshes.filter((mesh) => mesh.name.startsWith('Body'))
  const wheels = meshes.filter((mesh) => mesh.name.startsWith('Wheel'))
  if (body.length === 0) throw new Error('Vehicle model is missing its body meshes')

  const bounds = new Box3()
  for (const mesh of [...body, ...wheels]) bounds.expandByObject(mesh)
  const center = bounds.getCenter(new Vector3())
  const size = bounds.getSize(new Vector3())
  const scale = 3.8 / Math.max(size.x, size.y, size.z)
  const canonical = new Matrix4()
    .makeScale(scale, scale, scale)
    .multiply(new Matrix4().makeTranslation(-center.x, -bounds.min.y, -center.z))

  const canonicalGeometry = (mesh: Mesh) => mesh.geometry.clone().applyMatrix4(
    canonical.clone().multiply(mesh.matrixWorld),
  )
  const template = {
    body: body.map(canonicalGeometry),
    wheels: wheels.map(canonicalGeometry),
  }

  const geometries = new Set<BufferGeometry>()
  const materials = new Set<Material>()
  scene.traverse((child) => {
    const mesh = child as Mesh
    if (!mesh.isMesh) return
    geometries.add(mesh.geometry)
    if (Array.isArray(mesh.material)) {
      for (const material of mesh.material) materials.add(material)
    } else if (mesh.material) {
      materials.add(mesh.material)
    }
  })
  for (const geometry of geometries) geometry.dispose()
  for (const material of materials) material.dispose()
  return template
}

export async function parseVehicleGlb(buffer: ArrayBuffer): Promise<VehicleTemplate> {
  const gltf = await new GLTFLoader().parseAsync(buffer, '')
  return createVehicleTemplate(gltf.scene)
}

export async function loadVehicleTemplate(onProgress?: (fraction: number) => void): Promise<VehicleTemplate> {
  const gltf = await new GLTFLoader().loadAsync(VEHICLE_MODEL_URL, (event) => {
    if (onProgress && event.total) onProgress(Math.min(1, event.loaded / event.total))
  })
  return createVehicleTemplate(gltf.scene)
}

export function disposeVehicleTemplate(template: VehicleTemplate | null): void {
  if (!template) return
  for (const geometry of [...template.body, ...template.wheels]) geometry.dispose()
}

export function buildSourcedVehicle(template: VehicleTemplate, materials: GameMaterials): Group {
  const group = new Group()
  group.name = 'vehicle'
  group.userData = { role: 'prop', kind: 'vehicle', sourced: true }
  for (const [index, geometry] of template.body.entries()) {
    const mesh = new Mesh(geometry.clone(), materials.cityFacade)
    mesh.name = `vehicle-body-${index}`
    mesh.castShadow = true
    group.add(mesh)
  }
  for (const [index, geometry] of template.wheels.entries()) {
    const mesh = new Mesh(geometry.clone(), materials.enemyDark)
    mesh.name = `vehicle-wheel-${index}`
    mesh.castShadow = true
    group.add(mesh)
  }
  return group
}

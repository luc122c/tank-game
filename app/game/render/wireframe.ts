import type { Mesh, Object3D } from 'three/webgpu'

type WireColorMaterial = {
  wireframe?: boolean
  color?: { getHex: () => number; setHex: (value: number) => unknown }
}

const originalColors = new WeakMap<object, number>()

export function setModelWireframe(root: Object3D, enabled: boolean): void {
  root.traverse((child) => {
    const mesh = child as Mesh
    if (!mesh.isMesh || !mesh.material) return
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    for (const material of materials) {
      const wireMaterial = material as WireColorMaterial
      if (!('wireframe' in wireMaterial)) continue
      wireMaterial.wireframe = enabled
      if (enabled) {
        if (!originalColors.has(wireMaterial) && wireMaterial.color) {
          originalColors.set(wireMaterial, wireMaterial.color.getHex())
        }
        // White wire lines keep geometry readable against the dark-mode viewer backdrop.
        wireMaterial.color?.setHex(0xffffff)
      } else {
        const original = originalColors.get(wireMaterial)
        if (original !== undefined) {
          wireMaterial.color?.setHex(original)
          originalColors.delete(wireMaterial)
        }
      }
    }
  })
}

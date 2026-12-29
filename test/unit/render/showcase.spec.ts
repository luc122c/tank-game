import { expect, it } from 'vitest'
import { Box3 } from 'three/webgpu'
import { createMaterials } from '~/game/render/materials'
import { countTriangles } from '~/game/render/models'
import { buildShowcaseModel } from '~/game/render/showcase'
import { SHOWCASE_MODEL_IDS } from '~/data/modelGuide'

it('builds every catalog model as non-empty finite geometry', () => {
  const materials = createMaterials()
  for (const id of SHOWCASE_MODEL_IDS) {
    const model = buildShowcaseModel(id, materials)
    expect(model, id).toBeTruthy()
    expect(countTriangles(model!), id).toBeGreaterThan(0)
    const bounds = new Box3().setFromObject(model!)
    expect(bounds.isEmpty(), id).toBe(false)
    for (const value of [bounds.min.x, bounds.min.y, bounds.min.z, bounds.max.x, bounds.max.y, bounds.max.z]) {
      expect(Number.isFinite(value), id).toBe(true)
    }
  }
  expect(buildShowcaseModel('unknown-model', materials)).toBeNull()
})

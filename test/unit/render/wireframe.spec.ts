import { expect, it } from 'vitest'
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial } from 'three/webgpu'
import { setModelWireframe } from '~/game/render/wireframe'

it('toggles wireframe on every mesh material in a model hierarchy', () => {
  const root = new Group()
  const solid = new MeshStandardMaterial()
  const basic = new MeshBasicMaterial()
  const child = new Group()
  child.add(new Mesh(new BoxGeometry(1, 1, 1), [solid, basic]))
  root.add(child)

  solid.color.setHex(0x123456)
  basic.color.setHex(0xabcdef)

  setModelWireframe(root, true)
  expect(solid.wireframe).toBe(true)
  expect(basic.wireframe).toBe(true)
  expect(solid.color.getHex()).toBe(0xffffff)
  expect(basic.color.getHex()).toBe(0xffffff)

  setModelWireframe(root, false)
  expect(solid.wireframe).toBe(false)
  expect(basic.wireframe).toBe(false)
  expect(solid.color.getHex()).toBe(0x123456)
  expect(basic.color.getHex()).toBe(0xabcdef)

  solid.dispose()
  basic.dispose()
})

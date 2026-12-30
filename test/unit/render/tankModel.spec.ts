import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { Box3, Vector3 } from 'three/webgpu'
import { createMaterials } from '~/game/render/materials'
import {
  buildSourcedTank,
  computeTankAim,
  disposeTankTemplate,
  parseTankGlb,
  setTankAim,
  setTankWeapon,
} from '~/game/render/tankModel'
import { countTriangles } from '~/game/render/models'
import { buildSourcedVehicle, disposeVehicleTemplate, parseVehicleGlb } from '~/game/render/vehicleModel'

async function loadTemplate() {
  const bytes = readFileSync(join(process.cwd(), 'public/models/quaternius-tank.glb'))
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
  return parseTankGlb(buffer)
}

it('parses the sourced CC0 tank GLB into canonical parts and pivots', async () => {
  const template = await loadTemplate()
  expect(template.body.length).toBeGreaterThan(0)
  expect(template.tracks.length).toBeGreaterThan(0)
  expect(template.turret.length).toBeGreaterThan(0)
  expect(template.cannon.length).toBeGreaterThan(0)
  for (const value of [template.turretPivot.x, template.turretPivot.y, template.turretPivot.z, template.gunPivot.x, template.gunPivot.y, template.gunPivot.z]) {
    expect(Number.isFinite(value)).toBe(true)
  }
  expect(template.gunPivot.y).toBeGreaterThan(0.5)
  expect(template.turretTopY).toBeGreaterThan(0.2)
  expect(template.turretTopY).toBeLessThan(0.8)
  disposeTankTemplate(template)
})

it('builds recoloured player and wingman tanks with switchable weapon models and aim pivots', async () => {
  const template = await loadTemplate()
  const materials = createMaterials()
  const player = buildSourcedTank(template, 'player', 0, materials)
  const ally = buildSourcedTank(template, 'ally', 1, materials)
  expect(player.userData).toMatchObject({ role: 'tank', variant: 'player', sourced: true })
  expect(ally.userData).toMatchObject({ role: 'tank', variant: 'ally', allyIndex: 1, sourced: true, markerCount: 2 })
  expect(countTriangles(player)).toBeGreaterThan(1000)
  const bounds = new Box3().setFromObject(player)
  expect(bounds.isEmpty()).toBe(false)
  const size = bounds.getSize(new Vector3())
  expect(size.x).toBeGreaterThan(2)
  expect(size.y).toBeGreaterThan(1.5)
  expect(size.z).toBeGreaterThan(3)

  expect(player.getObjectByName('turret-pivot')).toBeTruthy()
  expect(player.getObjectByName('gun-pivot')).toBeTruthy()
  expect((player.getObjectByName('weapon-cannon') as { visible: boolean }).visible).toBe(true)
  expect((player.getObjectByName('weapon-rotary') as { visible: boolean }).visible).toBe(false)
  setTankWeapon(player, 'rotary')
  expect((player.getObjectByName('weapon-cannon') as { visible: boolean }).visible).toBe(false)
  expect((player.getObjectByName('weapon-rotary') as { visible: boolean }).visible).toBe(true)
  setTankWeapon(player, 'siege-rocket')
  expect((player.getObjectByName('weapon-siege-rocket') as { visible: boolean }).visible).toBe(true)
  setTankWeapon(player, 'cannon')
  expect((player.getObjectByName('weapon-cannon') as { visible: boolean }).visible).toBe(true)

  setTankAim(player, 0.3, 0.4)
  expect((player.getObjectByName('turret-pivot') as { rotation: { y: number } }).rotation.y).toBeCloseTo(-0.3)
  expect((player.getObjectByName('gun-pivot') as { rotation: { x: number } }).rotation.x).toBeCloseTo(0.4)
  setTankAim(player, 0, 99)
  expect((player.getObjectByName('gun-pivot') as { rotation: { x: number } }).rotation.x).toBeLessThanOrEqual(0.75)

  const aiming = computeTankAim({ x: 0, z: 0, heading: 0 }, { x: 0, z: -10, aimHeight: 5 }, 1)
  expect(aiming.yawRight).toBeCloseTo(0)
  expect(aiming.pitchUp).toBeGreaterThan(0.3)
  const right = computeTankAim({ x: 0, z: 0, heading: 0 }, { x: 10, z: 0, aimHeight: 1 }, 1)
  expect(right.yawRight).toBeCloseTo(Math.PI / 2)
  expect(computeTankAim({ x: 0, z: 0, heading: 0 }, undefined)).toEqual({ yawRight: 0, pitchUp: 0 })

  disposeTankTemplate(template)
})

it('parses and builds the sourced CC0 vehicle prop', async () => {
  const bytes = readFileSync(join(process.cwd(), 'public/models/quaternius-simple-car.glb'))
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
  const template = await parseVehicleGlb(buffer)
  expect(template.body.length).toBeGreaterThan(0)
  expect(template.wheels.length).toBeGreaterThan(0)
  const vehicle = buildSourcedVehicle(template, createMaterials())
  expect(vehicle.userData).toMatchObject({ role: 'prop', kind: 'vehicle', sourced: true })
  const bounds = new Box3().setFromObject(vehicle)
  const size = bounds.getSize(new Vector3())
  expect(size.x).toBeGreaterThan(2)
  expect(Math.max(size.x, size.z)).toBeGreaterThan(3)
  disposeVehicleTemplate(template)
})

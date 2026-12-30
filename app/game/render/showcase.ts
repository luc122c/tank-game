import type { Object3D } from 'three/webgpu'
import type { GameMaterials } from './materials'
import {
  buildConstructionWalker,
  buildGantryWalker,
  buildHeroBuilding,
  buildPerch,
  buildPickup,
  buildProp,
  buildProjectile,
  buildSkitter,
  buildTank,
} from './models'
import { buildSourcedTank } from './tankModel'
import type { TankTemplate } from './tankModel'
import type { VehicleTemplate } from './vehicleModel'
import { buildSourcedVehicle } from './vehicleModel'

const SHOWCASE_BUILDERS: Record<string, (materials: GameMaterials) => Object3D> = {
  'skitter': (materials) => buildSkitter(materials),
  'skitter-volatile': (materials) => buildSkitter(materials, true),
  'perch': (materials) => buildPerch(materials),
  'perch-volatile': (materials) => buildPerch(materials, true),
  'mini-boss': (materials) => buildConstructionWalker(materials),
  'boss': (materials) => buildGantryWalker(materials),
  'pickup-rotary': (materials) => buildPickup('rotary', materials),
  'pickup-siege-rocket': (materials) => buildPickup('siege-rocket', materials),
  'projectile-cannon': (materials) => buildProjectile('cannon', materials),
  'projectile-rotary': (materials) => buildProjectile('rotary', materials),
  'projectile-siege-rocket': (materials) => buildProjectile('siege-rocket', materials),
  'projectile-enemy': (materials) => buildProjectile('enemy', materials),
  'hero-building': (materials) => buildHeroBuilding(0, materials),
  'prop-barrier': (materials) => buildProp(0, materials),
  'prop-crate': (materials) => buildProp(1, materials),
  'prop-sign': (materials) => buildProp(2, materials),
  'prop-vehicle': (materials) => buildProp(3, materials),
}

export function buildShowcaseModel(
  id: string,
  materials: GameMaterials,
  tankTemplate: TankTemplate | null = null,
  vehicleTemplate: VehicleTemplate | null = null,
): Object3D | null {
  if (id === 'player-tank' || id === 'wingman-tank') {
    const variant = id === 'player-tank' ? 'player' : 'ally'
    return tankTemplate
      ? buildSourcedTank(tankTemplate, variant, 0, materials)
      : buildTank(variant, 0, materials)
  }
  if (id === 'prop-vehicle' && vehicleTemplate) {
    return buildSourcedVehicle(vehicleTemplate, materials)
  }
  return SHOWCASE_BUILDERS[id]?.(materials) ?? null
}

import type { Object3D } from 'three/webgpu'
import type { GameMaterials } from './materials'
import {
  buildConstructionWalker,
  buildHeroBuilding,
  buildPerch,
  buildPickup,
  buildProp,
  buildProjectile,
  buildSkitter,
  buildTank,
  buildTowerWalker,
} from './models'

const SHOWCASE_BUILDERS: Record<string, (materials: GameMaterials) => Object3D> = {
  'player-tank': (materials) => buildTank('player', 0, materials),
  'wingman-tank': (materials) => buildTank('ally', 0, materials),
  'skitter': (materials) => buildSkitter(materials),
  'skitter-volatile': (materials) => buildSkitter(materials, true),
  'perch': (materials) => buildPerch(materials),
  'perch-volatile': (materials) => buildPerch(materials, true),
  'mini-boss': (materials) => buildConstructionWalker(materials),
  'boss': (materials) => buildTowerWalker(materials),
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

export function buildShowcaseModel(id: string, materials: GameMaterials): Object3D | null {
  return SHOWCASE_BUILDERS[id]?.(materials) ?? null
}

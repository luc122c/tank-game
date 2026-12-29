import type { PickupKind, TuningConfig, WeaponId } from './types'

export type PickupTarget = {
  hp: number
  maxHp: number
  weapon: WeaponId
  ammo: number | null
}

export function ammoForWeapon(weapon: WeaponId, tuning: TuningConfig): number | null {
  return tuning.weapons[weapon].ammo
}

export function applyPickup(tank: PickupTarget, kind: PickupKind, tuning: TuningConfig): void {
  tank.hp = Math.min(tank.maxHp, tank.hp + tuning.pickups.heal)
  const pickupAmmo = tuning.weapons[kind].ammo ?? 0
  if (tank.weapon === kind) {
    tank.ammo = (tank.ammo ?? 0) + pickupAmmo
  } else {
    tank.weapon = kind
    tank.ammo = pickupAmmo
  }
}

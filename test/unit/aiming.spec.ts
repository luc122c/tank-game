import { expect, it } from 'vitest'
import { selectLockTarget } from '~/game/aiming'
import { DEFAULT_TUNING } from '~/game/config'
import type { EnemySnapshot, TankSnapshot } from '~/game/types'

function makeTank(overrides: Partial<TankSnapshot> = {}): TankSnapshot {
  return {
    participantId: 'p0',
    role: 'player',
    displayName: 'Player',
    x: 0,
    z: 0,
    heading: 0,
    hp: 100,
    maxHp: 100,
    alive: true,
    respawnTicks: 0,
    invulnTicks: 0,
    weapon: 'cannon',
    ammo: null,
    lockTargetId: null,
    ...overrides,
  }
}

function makeEnemy(id: string, x: number, z: number, overrides: Partial<EnemySnapshot> = {}): EnemySnapshot {
  return {
    id,
    kind: 'skitter',
    x,
    z,
    heading: 0,
    aimRadius: 0.5,
    aimHeight: 0.8,
    hp: 20,
    maxHp: 20,
    alive: true,
    volatile: false,
    ...overrides,
  }
}

const args = (enemies: EnemySnapshot[], tank = makeTank(), currentId: string | null = null, tuning = DEFAULT_TUNING) => ({
  tank,
  enemies,
  currentId,
  tuning,
})

it('locks an on-axis enemy in front within range', () => {
  expect(selectLockTarget(args([makeEnemy('e1', 0, -10)]))).toBe('e1')
})

it('rejects a target outside the narrow corridor until the tank turns toward it', () => {
  const x = Math.sin(0.3) * 10
  const z = -Math.cos(0.3) * 10
  const target = makeEnemy('e1', x, z)
  expect(selectLockTarget(args([target], makeTank({ heading: 0 })))).toBeNull()
  expect(selectLockTarget(args([target], makeTank({ heading: 0.3 })))).toBe('e1')
})

it('keeps a sticky current target while eligible even if another is closer to centre', () => {
  const centre = makeEnemy('e1', 0, -10)
  const edge = makeEnemy('e2', Math.sin(0.09) * 10, -Math.cos(0.09) * 10)
  expect(selectLockTarget(args([centre, edge], makeTank(), 'e2'))).toBe('e2')
  expect(selectLockTarget(args([centre, edge], makeTank(), 'e1'))).toBe('e1')
  expect(selectLockTarget(args([centre, edge], makeTank(), 'missing'))).toBe('e1')
})

it('allows a large boss aim radius off-axis when its body overlaps the corridor', () => {
  const boss = makeEnemy('boss', Math.sin(0.3) * 20, -Math.cos(0.3) * 20, { kind: 'boss', aimRadius: 4 })
  expect(selectLockTarget(args([boss], makeTank({ heading: 0 })))).toBe('boss')
})

it('rejects enemies behind the tank and enemies out of range', () => {
  expect(selectLockTarget(args([makeEnemy('behind', 0, 10)]))).toBeNull()
  expect(selectLockTarget(args([makeEnemy('behind-boss', 0, 10, { kind: 'boss', aimRadius: 8 })]))).toBeNull()
  expect(selectLockTarget(args([makeEnemy('far', 0, -41)]))).toBeNull()
  expect(selectLockTarget(args([makeEnemy('dead', 0, -5, { alive: false })]))).toBeNull()
  expect(selectLockTarget(args([makeEnemy('zero', 0, 0)]))).toBeNull()
})

it('breaks ties by lowest id, then nearest distance', () => {
  const left = makeEnemy('e2', -0.5, -Math.cos(0.05) * 10)
  const right = makeEnemy('e1', 0.5, -Math.cos(0.05) * 10)
  expect(selectLockTarget(args([left, right]))).toBe('e1')

  const nearer = makeEnemy('e2', 0, -8)
  const farther = makeEnemy('e1', 0, -15)
  expect(selectLockTarget(args([farther, nearer]))).toBe('e2')
})

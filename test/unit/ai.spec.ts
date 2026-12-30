import { expect, it } from 'vitest'
import { WingmanController } from '~/game/ai'
import { DEFAULT_TUNING } from '~/game/config'
import { SeededRng } from '~/game/rng'
import type { EnemySnapshot, HazardSnapshot, InputCommand, TankSnapshot } from '~/game/types'

const NONE: InputCommand = { forward: false, reverse: false, left: false, right: false, fire: false, pause: false }

function makeTank(participantId: string, x: number, z: number, overrides: Partial<TankSnapshot> = {}): TankSnapshot {
  return {
    participantId,
    role: participantId === 'p0' ? 'player' : 'ally',
    displayName: participantId,
    x,
    z,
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

function makeController() {
  return new WingmanController({ tuning: DEFAULT_TUNING, rng: new SeededRng(7) })
}

function commandFor(
  controller: WingmanController,
  opts: {
    tank?: Partial<TankSnapshot>
    player?: Partial<TankSnapshot>
    tanks?: TankSnapshot[]
    enemies?: EnemySnapshot[]
    hazards?: HazardSnapshot[]
    tick?: number
    participantId?: string
  } = {},
): InputCommand {
  const participantId = opts.participantId ?? 'p1'
  const tank = makeTank(participantId, 0, 0, opts.tank)
  const player = makeTank('p0', 0, 5, opts.player)
  const allies = ['p1', 'p2', 'p3'].filter((id) => id !== participantId).map((id) => makeTank(id, 30, 30))
  const tanks = opts.tanks ?? [player, tank, ...allies]
  return controller.computeCommand({
    participantId,
    tank,
    player,
    tanks,
    enemies: opts.enemies ?? [],
    hazards: opts.hazards ?? [],
    arena: { width: 60, depth: 50 },
    tick: opts.tick ?? 0,
  })
}

it('uses deterministic commands for the same seed and state sequence', () => {
  const run = () => {
    const controller = makeController()
    const commands: InputCommand[] = []
    for (let tick = 0; tick < 40; tick += 1) {
      commands.push(commandFor(controller, {
        tank: { x: 0, z: 0, heading: tick * 0.1, lockTargetId: 'e1' },
        enemies: [makeEnemy('e1', 0, -10)],
        tick,
      }))
    }
    return commands
  }
  expect(run()).toEqual(run())
  expect(DEFAULT_TUNING.wingman).toMatchObject({
    respawnTicks: 300,
    reactionTicks: 18,
    retargetTicks: 60,
    separation: 2.5,
    edgeMargin: 2,
  })
})

it('drives forward toward an enemy straight ahead and holds Fire only after reactionTicks of lock', () => {
  const controller = makeController()
  const enemies = [makeEnemy('e1', 0, -10)]
  for (let tick = 0; tick < DEFAULT_TUNING.wingman.reactionTicks; tick += 1) {
    const command = commandFor(controller, {
      tank: { lockTargetId: 'e1' },
      enemies,
      tick,
    })
    expect(command.forward).toBe(true)
    expect(command.left).toBe(false)
    expect(command.right).toBe(false)
    expect(command.fire).toBe(false)
  }
  const ready = commandFor(controller, {
    tank: { lockTargetId: 'e1' },
    enemies,
    tick: DEFAULT_TUNING.wingman.reactionTicks,
  })
  expect(ready).toMatchObject({ forward: true, left: false, right: false, fire: true })

  const lost = commandFor(controller, {
    tank: { lockTargetId: null },
    enemies,
    tick: DEFAULT_TUNING.wingman.reactionTicks + 1,
  })
  expect(lost.fire).toBe(false)
})

it('turns toward an enemy outside the corridor or behind and does not fire without a lock', () => {
  const controller = makeController()
  const headingRight = commandFor(controller, {
    tank: { heading: 0, lockTargetId: null },
    enemies: [makeEnemy('e1', 10, 0)],
  })
  expect(headingRight.right).toBe(true)
  expect(headingRight.left).toBe(false)
  expect(headingRight.forward).toBe(false)
  expect(headingRight.fire).toBe(false)

  const behind = commandFor(controller, {
    tank: { heading: 0, lockTargetId: null },
    enemies: [makeEnemy('e2', 0, 10)],
  })
  expect(behind.fire).toBe(false)
  expect(behind.forward).toBe(false)
  expect(behind.right || behind.left).toBe(true)

  const alignedNoLock = commandFor(controller, {
    tank: { heading: Math.atan2(10, 0), lockTargetId: null },
    enemies: [makeEnemy('e1', 10, 0)],
    tick: 200,
  })
  expect(alignedNoLock.forward).toBe(true)
  expect(alignedNoLock.left || alignedNoLock.right).toBe(true)
  expect(alignedNoLock.fire).toBe(false)
})

it('prioritises bosses over volatile enemies over nearest enemies and breaks ties by lowest id', () => {
  const controller = makeController()
  const nearest = makeEnemy('e1', 0, -5)
  const volatile = makeEnemy('e2', 5, -10, { volatile: true })
  const boss = makeEnemy('e3', -10, -10, { kind: 'boss', aimRadius: 4 })
  const all = commandFor(controller, { enemies: [nearest, volatile, boss] })
  expect(all.left).toBe(true)
  expect(all.right).toBe(false)

  const noBoss = commandFor(controller, { enemies: [nearest, volatile], tick: 100 })
  expect(noBoss.right).toBe(true)
  expect(noBoss.left).toBe(false)

  const noVolatile = commandFor(controller, { enemies: [nearest], tick: 200 })
  expect(noVolatile.forward).toBe(true)
  expect(noVolatile.left).toBe(false)
  expect(noVolatile.right).toBe(false)

  const tie = commandFor(controller, {
    enemies: [makeEnemy('e2', 5, -10), makeEnemy('e1', -5, -10)],
    tick: 300,
  })
  expect(tie.left).toBe(true)
  expect(tie.right).toBe(false)
})

it('keeps its target for retargetTicks before switching, but switches immediately when it dies', () => {
  const controller = makeController()
  const normal = makeEnemy('e1', 5, -10)
  const boss = makeEnemy('boss', -10, -10, { kind: 'boss', aimRadius: 4 })
  expect(commandFor(controller, { enemies: [normal], tick: 0 }).right).toBe(true)
  expect(commandFor(controller, { enemies: [normal, boss], tick: 10 }).right).toBe(true)
  expect(commandFor(controller, { enemies: [normal, boss], tick: 59 }).right).toBe(true)
  const switched = commandFor(controller, { enemies: [normal, boss], tick: DEFAULT_TUNING.wingman.retargetTicks })
  expect(switched.left).toBe(true)
  expect(switched.right).toBe(false)

  const dyingController = makeController()
  expect(commandFor(dyingController, { enemies: [normal], tick: 0 }).right).toBe(true)
  const immediate = commandFor(dyingController, { enemies: [boss], tick: 1 })
  expect(immediate.left).toBe(true)
  expect(immediate.right).toBe(false)
})

it('returns to role-relative formation slots when there are no enemies', () => {
  const controller = makeController()
  const player = makeTank('p0', 0, 0)
  const p1 = makeTank('p1', 0, 0)
  const p2 = makeTank('p2', 0, 0)
  const p3 = makeTank('p3', 0, 0)
  const tanks = [player, p1, p2, p3]
  const leftSlot = commandFor(controller, { tank: p1, player, tanks, participantId: 'p1' })
  const rightSlot = commandFor(controller, { tank: p2, player, tanks, participantId: 'p2' })
  expect(leftSlot.left).toBe(true)
  expect(leftSlot.fire).toBe(false)
  expect(rightSlot.right).toBe(true)
  expect(leftSlot.left).not.toBe(rightSlot.left)

  // At the formation slot (p1 slot rotated by player heading 90deg is (-3,-4)),
  // turn to match the player's heading without firing or driving.
  const atSlot = commandFor(controller, {
    tank: makeTank('p1', -3, -4, { heading: 0 }),
    player: makeTank('p0', 0, 0, { heading: Math.PI / 2 }),
    tanks: [makeTank('p0', 0, 0, { heading: Math.PI / 2 }), makeTank('p1', -3, -4, { heading: 0 })],
    participantId: 'p1',
  })
  expect(atSlot.forward).toBe(false)
  expect(atSlot.reverse).toBe(false)
  expect(atSlot.fire).toBe(false)
  expect(atSlot.right || atSlot.left).toBe(true)
})

it('avoids a telegraphed hazard first and does not fire while escaping', () => {
  const controller = makeController()
  const enemies = [makeEnemy('e1', 0, -10)]
  const hazard: HazardSnapshot = { id: 'h1', shape: 'circle', x: 0, z: 0, radius: 5 }
  const aligned = commandFor(controller, {
    tank: { x: 0, z: 0, heading: Math.PI / 2, lockTargetId: 'e1' },
    enemies,
    hazards: [hazard],
    tick: 40,
  })
  expect(aligned.fire).toBe(false)
  expect(aligned.forward).toBe(true)

  const offCentre = commandFor(controller, {
    tank: { x: 4, z: 0, heading: 0, lockTargetId: 'e1' },
    enemies,
    hazards: [hazard],
    tick: 40,
  })
  expect(offCentre.fire).toBe(false)
  expect(offCentre.right).toBe(true)
})

it('sends wingmen to distinct flank slots around a shared target instead of stacking in one spot', () => {
  const controller = makeController()
  const player = makeTank('p0', 0, 8)
  const p1 = makeTank('p1', 0, 0)
  const p2 = makeTank('p2', 0, 0)
  const p3 = makeTank('p3', 0, 0)
  const tanks = [player, p1, p2, p3]
  const enemies = [makeEnemy('boss', 0, -6, { kind: 'boss', aimRadius: 4 })]
  const left = commandFor(controller, { tank: p1, player, tanks, enemies, participantId: 'p1' })
  const right = commandFor(controller, { tank: p2, player, tanks, enemies, participantId: 'p2' })
  const opposite = commandFor(controller, { tank: p3, player, tanks, enemies, participantId: 'p3' })
  expect(left.forward || left.reverse || left.right || left.left).toBe(true)
  expect(left.fire).toBe(false)
  expect(right.right).toBe(true)
  expect(right.left).toBe(false)
  expect(opposite.left).toBe(true)
  expect(opposite.right).toBe(false)
})

it('spreads same-tier wingman targets across different enemies', () => {
  const controller = makeController()
  const player = makeTank('p0', 0, 8)
  const p1 = makeTank('p1', 0, 0)
  const p2 = makeTank('p2', 0, 0)
  const p3 = makeTank('p3', 0, 0)
  const tanks = [player, p1, p2, p3]
  const enemies = [
    makeEnemy('e1', -6, -10),
    makeEnemy('e2', 0, -10),
    makeEnemy('e3', 6, -10),
  ]
  const first = commandFor(controller, { tank: p1, player, tanks, enemies, participantId: 'p1' })
  const second = commandFor(controller, { tank: p2, player, tanks, enemies, participantId: 'p2' })
  const third = commandFor(controller, { tank: p3, player, tanks, enemies, participantId: 'p3' })
  expect(first.left || first.right).toBe(false)
  expect(second.left || second.right).toBe(true)
  expect(third.left || third.right).toBe(true)
  expect(new Set([first, second, third].map((command) => `${command.left}:${command.right}`)).size).toBeGreaterThan(1)
})

it('returns all-false input for a dead or respawning tank', () => {
  const controller = makeController()
  const dead = commandFor(controller, {
    tank: { alive: false, hp: 0, respawnTicks: 100, lockTargetId: 'e1' },
    enemies: [makeEnemy('e1', 0, -10)],
    tick: 40,
  })
  expect(dead).toEqual(NONE)
})

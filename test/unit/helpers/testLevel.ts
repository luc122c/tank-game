import type { LevelDefinition, Participant } from '~/game/types'

const BASE_TEST_LEVEL: LevelDefinition = {
  id: 'test',
  displayName: 'Test Arena',
  theme: 'test',
  arena: { width: 60, depth: 50 },
  collision: { blockers: [] },
  assets: { textures: [], models: [], audio: [] },
  environment: { skyColor: '#79b8e8', fogColor: '#a9c9dd', groundAccent: '#d99a2b' },
  camera: { distance: 10, height: 6, lookAhead: 6, fovDeg: 60 },
  tankStart: { x: 0, z: 10 },
  allyStarts: [
    { x: -3, z: 12 },
    { x: 3, z: 12 },
    { x: 0, z: 15 },
  ],
  phases: [
    {
      id: 'swarm',
      kind: 'swarm',
      title: 'Test Swarm',
      intro: { text: 'Destroy test robots', durationTicks: 2 },
      timerSec: 10,
      objectives: [{ type: 'destroy-quota', enemyKinds: ['skitter', 'perch'], count: 2 }],
      spawn: {
        type: 'swarm',
        quotaByKind: { skitter: 1, perch: 1 },
        volatileChance: 0,
        activeCap: { high: 4, low: 2 },
        spawnIntervalTicks: 1,
      },
      onClear: [],
      onFail: 'end-run',
    },
    {
      id: 'mini-boss',
      kind: 'boss',
      title: 'Test Mini-boss',
      intro: { text: 'Mini-boss', durationTicks: 2 },
      timerSec: 10,
      objectives: [{ type: 'defeat-boss', bossKind: 'mini-boss', hp: 40 }],
      spawn: { type: 'boss', bossKind: 'mini-boss', start: { x: 0, z: -10 } },
      onClear: [{ type: 'collapse-hero-building', buildingIndex: 0 }],
      onFail: 'end-run',
    },
    {
      id: 'boss',
      kind: 'boss',
      title: 'Test Boss',
      intro: { text: 'Boss', durationTicks: 2 },
      timerSec: 10,
      objectives: [
        {
          type: 'defeat-boss',
          bossKind: 'boss',
          hp: 80,
          escalateAtHpFraction: 0.5,
          onEscalate: [{ type: 'collapse-hero-building', buildingIndex: 1 }],
        },
      ],
      spawn: { type: 'boss', bossKind: 'boss', start: { x: 0, z: -12 } },
      onClear: [],
      onFail: 'end-run',
    },
  ],
  props: [
    { id: 'test-prop-barrier', kind: 'barrier', x: -8, z: 0, radius: 1.2, hp: 20 },
    { id: 'test-prop-crate', kind: 'crate', x: 8, z: 0, radius: 1, hp: 15 },
  ],
  heroBuildings: [
    { id: 'test-tower-0', x: -22, z: -4, width: 8, depth: 8, height: 20, hp: 60, collapse: 'phase-effect', fracturePieces: 4 },
    { id: 'test-tower-1', x: 22, z: -4, width: 8, depth: 8, height: 20, hp: 60, collapse: 'phase-effect', fracturePieces: 4 },
    { id: 'test-tower-2', x: 0, z: -20, width: 8, depth: 6, height: 24, hp: 40, collapse: 'on-damage', fracturePieces: 4 },
  ],
}

export function makeTestLevel(overrides: Partial<LevelDefinition> = {}): LevelDefinition {
  return structuredClone({ ...BASE_TEST_LEVEL, ...overrides })
}

export function makeTestParticipants(allyCount: 0 | 1 | 2 | 3 = 0): Participant[] {
  const allies: Participant[] = [
    { id: 'p1', slot: 1, control: 'ai', displayName: 'Alpha', teamId: 'squad' },
    { id: 'p2', slot: 2, control: 'ai', displayName: 'Bravo', teamId: 'squad' },
    { id: 'p3', slot: 3, control: 'ai', displayName: 'Charlie', teamId: 'squad' },
  ]
  return [{ id: 'p0', slot: 0, control: 'local-human', teamId: 'squad' }, ...allies.slice(0, allyCount)]
}

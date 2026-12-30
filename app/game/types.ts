export type Vec2 = { x: number; z: number }
export type Vec3 = { x: number; y: number; z: number }
export type EntityId = string

export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends readonly unknown[]
    ? T[K]
    : T[K] extends object
      ? DeepPartial<T[K]>
      : T[K]
}

export type InputCommand = {
  forward: boolean
  reverse: boolean
  left: boolean
  right: boolean
  fire: boolean
  pause: boolean
}

export const PARTICIPANT_CONTROLS = ['local-human', 'ai', 'remote-human'] as const
export type ParticipantControl = (typeof PARTICIPANT_CONTROLS)[number]
export type Participant = {
  id: string
  slot: number
  control: ParticipantControl
  displayName?: string
  teamId?: string
}

export const WEAPON_IDS = ['cannon', 'rotary', 'siege-rocket'] as const
export type WeaponId = (typeof WEAPON_IDS)[number]

export const PICKUP_KINDS = ['rotary', 'siege-rocket'] as const
export type PickupKind = (typeof PICKUP_KINDS)[number]

export const ENEMY_KINDS = ['skitter', 'perch', 'mini-boss', 'boss'] as const
export type EnemyKind = (typeof ENEMY_KINDS)[number]

export const QUALITY_LEVELS = ['high', 'low'] as const
export type QualityLevel = (typeof QUALITY_LEVELS)[number]

export type PhaseEffect = { type: 'collapse-hero-building'; buildingIndex: number }
export type BlockerDef = { x: number; z: number; radius: number }

export type ObjectiveDef =
  | { type: 'destroy-quota'; enemyKinds: EnemyKind[]; count: number }
  | {
      type: 'defeat-boss'
      bossKind: 'mini-boss' | 'boss'
      hp: number
      escalateAtHpFraction?: number
      onEscalate?: PhaseEffect[]
    }

export type SpawnDef =
  | {
      type: 'swarm'
      quotaByKind: { skitter: number; perch: number }
      volatileChance: number
      activeCap: { high: number; low: number }
      spawnIntervalTicks: number
    }
  | { type: 'boss'; bossKind: 'mini-boss' | 'boss'; start: Vec2 }

export type PhaseDefinition = {
  id: string
  kind: 'swarm' | 'boss'
  title: string
  intro: { text: string; durationTicks: number }
  timerSec: number
  objectives: ObjectiveDef[]
  spawn: SpawnDef
  onClear: PhaseEffect[]
  onFail: 'end-run'
}

export type PropDef = {
  id: string
  kind: 'barrier' | 'crate' | 'sign' | 'vehicle'
  x: number
  z: number
  radius: number
  hp: number
}

export type HeroBuildingDef = {
  id: string
  x: number
  z: number
  width: number
  depth: number
  height: number
  hp: number
  collapse: 'phase-effect' | 'on-damage'
  fracturePieces: number
}

export type LevelDefinition = {
  id: string
  displayName: string
  theme: string
  arena: { width: number; depth: number }
  collision: { blockers: BlockerDef[] }
  assets: { textures: string[]; models: string[]; audio: string[] }
  environment: { skyColor: string; fogColor: string; groundAccent: string }
  camera: { distance: number; height: number; lookAhead: number; fovDeg: number }
  tankStart: Vec2
  allyStarts: Vec2[]
  phases: PhaseDefinition[]
  props: PropDef[]
  heroBuildings: HeroBuildingDef[]
  tuningOverrides?: Partial<TuningConfig>
}

export type GameModeDefinition = {
  id: string
  kind: 'pve' | 'pvp' | 'team-pvp' | 'coop'
  displayName: string
  participants: {
    min: number
    max: number
    aiFill: boolean
    teams: boolean
    allowedControls: ParticipantControl[]
  }
  friendlyFire: boolean
  winCondition: 'complete-level' | 'eliminate' | 'highest-score'
  scoring: 'pve' | 'pvp'
  phases: 'level-default' | string[]
  matchSettings?: { timeLimitSec?: number; scoreLimit?: number; respawnDelayTicks?: number }
}

export type WeaponTuning = {
  damage: number
  intervalTicks: number
  projectileSpeed: number
  ammo: number | null
  splashRadius: number
  cooldownTicks: number
  staggerTicks: number
}

export type WingmanTuning = {
  respawnTicks: number
  reactionTicks: number
  retargetTicks: number
  formationOffsets: Vec2[]
  separation: number
  edgeMargin: number
  turnGain: number
  stopDistance: number
  hazardMargin: number
}

export type TuningConfig = {
  tank: {
    maxHp: number
    halfWidth: number
    halfLength: number
    forwardSpeed: number
    reverseSpeed: number
    turnRateRad: number
    hitInvulnTicks: number
    respawnInvulnTicks: number
    playerRespawnTicks: number
    playerRespawnPenaltyTicks: number
  }
  lock: { halfAngleRad: number; range: number }
  weapons: Record<WeaponId, WeaponTuning>
  swarm: {
    skitter: {
      hp: number
      speed: number
      contactDamage: number
      contactCooldownTicks: number
      halfWidth: number
      halfLength: number
      aimRadius: number
      aimHeight: number
    }
    perch: {
      hp: number
      attackIntervalTicks: number
      projectileSpeed: number
      damage: number
      attackRange: number
      aimRadius: number
      aimHeight: number
    }
    volatile: { chainRadius: number }
    rotaryMilestones: number[]
  }
  pickups: { radius: number; ttlTicks: number; heal: number }
  miniBoss: {
    aimRadius: number
    aimHeight: number
    moveSpeed: number
    turnRateRad: number
    attackIntervalTicks: number
    sweep: { windupTicks: number; activeTicks: number; range: number; radius: number; halfAngleRad: number; damage: number }
    rubble: { windupTicks: number; radius: number; damage: number; circles: number; spread: number }
    stomp: { windupTicks: number; radius: number; damage: number }
    pickupThresholds: number[]
  }
  boss: {
    aimRadius: number
    aimHeight: number
    moveSpeed: number
    turnRateRad: number
    attackIntervalTicks: number
    slam: { windupTicks: number; activeTicks: number; radius: number; damage: number; ringCount: number; ringSpeed: number }
    barrage: { windupTicks: number; radius: number; damage: number; circles: number; spread: number }
    sweep: { windupTicks: number; activeTicks: number; halfWidth: number; safeSideWidth: number; damage: number }
    phase2IntervalMultiplier: number
    phase2ExtraCircles: number
    pickupThresholds: number[]
  }
  destructibles: { propHp: number; heroBuildingHp: number }
  wingman: WingmanTuning
}

export type ScoreValues = {
  droneKill: number
  volatileKill: number
  propDestroyed: number
  heroBuildingCollapsed: number
  miniBossDefeated: number
  bossDefeated: number
  phaseClear: number
  timeBonusPerSecond: number
  winBonus: number
}

export type RunSummary = {
  outcome: 'win' | 'run-over'
  score: number
  phaseId: string
  phaseIndex: number
  kills: number
  durationTicks: number
  deaths: number
  allyDeaths?: number
}

export type HazardSnapshot = {
  id: EntityId
  shape: 'circle'
  x: number
  z: number
  radius: number
}

export type TankSnapshot = {
  participantId: string
  role: 'player' | 'ally'
  displayName: string
  x: number
  z: number
  heading: number
  hp: number
  maxHp: number
  alive: boolean
  respawnTicks: number
  invulnTicks: number
  weapon: WeaponId
  ammo: number | null
  lockTargetId: EntityId | null
}

export type EnemySnapshot = {
  id: EntityId
  kind: EnemyKind
  x: number
  z: number
  heading: number
  aimRadius: number
  aimHeight: number
  hp: number
  maxHp: number
  alive: boolean
  volatile: boolean
}

export type ProjectileSnapshot = {
  id: EntityId
  ownerId: string
  ownerKind: 'tank' | 'enemy'
  weapon: WeaponId | 'enemy'
  x: number
  y: number
  z: number
  heading: number
  targetId: EntityId | null
}

export type PickupSnapshot = {
  id: EntityId
  kind: PickupKind
  x: number
  z: number
  ttlTicks: number
}

export type DestructibleSnapshot = {
  id: string
  kind: 'prop' | 'hero-building'
  defIndex: number
  x: number
  z: number
  hp: number
  maxHp: number
  destroyed: boolean
}

export type SimPhase = {
  index: number
  id: string
  kind: 'swarm' | 'boss'
  stage: 'intro' | 'playing'
  title: string
  timerTicks: number
  quotaRemaining: number | null
  bossHp: number | null
  bossMaxHp: number | null
}

export type SimSnapshot = {
  tick: number
  seed: number
  quality: QualityLevel
  phaseIndex: number
  phase: SimPhase | null
  tanks: TankSnapshot[]
  enemies: EnemySnapshot[]
  projectiles: ProjectileSnapshot[]
  pickups: PickupSnapshot[]
  destructibles: DestructibleSnapshot[]
  hazards: HazardSnapshot[]
  score: number
  ended: boolean
  result: RunSummary | null
}

export type AllyHud = {
  participantId: string
  name: string
  hp: number
  maxHp: number
  alive: boolean
  respawnTicks: number
}

export type HudSnapshot = {
  score: number
  phaseIndex: number
  phaseCount: number
  phaseKind: 'swarm' | 'boss' | null
  phaseLabel: string
  stage: 'intro' | 'playing' | 'results'
  timerTicks: number
  quotaRemaining: number | null
  bossHp: number | null
  bossMaxHp: number | null
  tankHp: number
  tankMaxHp: number
  alive: boolean
  weapon: WeaponId
  ammo: number | null
  lockTargetId: EntityId | null
  allies: AllyHud[]
}

export type PhaseIntroEvent = {
  type: 'phase-intro'
  phaseIndex: number
  phaseId: string
  title: string
  introText: string
  durationTicks: number
}

export type PhaseStartedEvent = {
  type: 'phase-started'
  phaseIndex: number
  phaseId: string
  timerTicks: number
}

export type PhaseClearedEvent = {
  type: 'phase-cleared'
  phaseIndex: number
  phaseId: string
  timeBonus: number
  clearBonus: number
  score: number
}

export type RunEndedEvent = {
  type: 'run-ended'
  result: RunSummary
}

export type EnemyKilledEvent = {
  type: 'enemy-killed'
  id: EntityId
  kind: EnemyKind
  x: number
  z: number
  volatile: boolean
  points: number
}

export type ShotFiredEvent = {
  type: 'shot-fired'
  ownerId: string
  weapon: WeaponId | 'enemy'
  x: number
  y: number
  z: number
}

export type ExplosionEvent = {
  type: 'explosion'
  x: number
  y: number
  z: number
  radius: number
}

export type PickupSpawnedEvent = {
  type: 'pickup-spawned'
  id: EntityId
  kind: PickupKind
  x: number
  z: number
}

export type PickupCollectedEvent = {
  type: 'pickup-collected'
  id: EntityId
  kind: PickupKind
}

export type TankDamagedEvent = {
  type: 'tank-damaged'
  participantId: string
  hp: number
  /** Enemy or boss that caused the damage, when applicable (used for attack animations). */
  sourceId?: string
}

export type EnemyAttackEvent = {
  type: 'enemy-attack'
  id: EntityId
  attack: string
  /** Attack wind-up length in simulation ticks, when the attack is telegraphed. */
  durationTicks?: number
}

export type TankDestroyedEvent = {
  type: 'tank-destroyed'
  participantId: string
  x: number
  z: number
}

export type TankRespawnedEvent = {
  type: 'tank-respawned'
  participantId: string
  x: number
  z: number
}

export type LockChangedEvent = {
  type: 'lock-changed'
  targetId: EntityId | null
}

export type PropDestroyedEvent = {
  type: 'prop-destroyed'
  id: string
  defIndex: number
  x: number
  z: number
  points: number
}

export type BuildingCollapsedEvent = {
  type: 'building-collapsed'
  id: string
  defIndex: number
  x: number
  z: number
  points: number
}

export type BossStaggeredEvent = {
  type: 'boss-staggered'
  id: string
  ticks: number
}

export type SimEvent =
  | PhaseIntroEvent
  | PhaseStartedEvent
  | PhaseClearedEvent
  | RunEndedEvent
  | EnemyKilledEvent
  | ShotFiredEvent
  | ExplosionEvent
  | PickupSpawnedEvent
  | PickupCollectedEvent
  | TankDamagedEvent
  | EnemyAttackEvent
  | TankDestroyedEvent
  | TankRespawnedEvent
  | LockChangedEvent
  | PropDestroyedEvent
  | BuildingCollapsedEvent
  | BossStaggeredEvent

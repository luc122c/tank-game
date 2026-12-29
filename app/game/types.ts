export type Vec2 = { x: number; z: number }
export type Vec3 = { x: number; y: number; z: number }
export type EntityId = string

export type InputCommand = {
  forward: boolean
  reverse: boolean
  left: boolean
  right: boolean
  fire: boolean
  pause: boolean
}

export type ParticipantControl = 'local-human' | 'ai' | 'remote-human'
export type Participant = {
  id: string
  slot: number
  control: ParticipantControl
  displayName?: string
  teamId?: string
}

export type WeaponId = 'cannon' | 'rotary' | 'siege-rocket'
export type PickupKind = 'rotary' | 'siege-rocket'
export type EnemyKind = 'skitter' | 'perch' | 'mini-boss' | 'boss'
export type QualityLevel = 'high' | 'low'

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
    radius: number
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
      radius: number
      aimRadius: number
      aimHeight: number
    }
    perch: {
      hp: number
      attackIntervalTicks: number
      projectileSpeed: number
      damage: number
      attackRange: number
      radius: number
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
    attackIntervalTicks: number
    sweep: { windupTicks: number; activeTicks: number; range: number; halfAngleRad: number; damage: number }
    rubble: { windupTicks: number; radius: number; damage: number; circles: number; spread: number }
    stomp: { windupTicks: number; radius: number; damage: number }
    pickupThresholds: number[]
  }
  boss: {
    aimRadius: number
    aimHeight: number
    moveSpeed: number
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

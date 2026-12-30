import { DEFAULT_TUNING, SIM_DT, SIM_HZ } from './config'
import { WingmanController } from './ai'
import { selectLockTarget } from './aiming'
import { SeededRng } from './rng'
import {
  phaseClearBonus,
  scoreForBossDefeat,
  scoreForEnemyKill,
  scoreForHeroBuildingCollapse,
  scoreForPropDestruction,
  timeBonusFor,
  winBonus,
} from './scoring'
import { applyPickup } from './weapons'
import { stepTankMovement } from './systems/movement'
import { SwarmDirector } from './systems/swarm'
import { closestPointOnBox, resolveTankTankOverlaps } from './systems/collision'
import type { RectBlocker } from './systems/collision'
import type { SwarmEnemy } from './systems/swarm'
import { BossDirector } from './systems/bosses'
import {
  createDestructibleSnapshots,
  distanceToDestructible,
  getDestructibleDef,
  isPointInDestructible,
} from './systems/destruction'
import type {
  DeepPartial,
  DestructibleSnapshot,
  EnemyKind,
  EnemySnapshot,
  GameModeDefinition,
  HazardSnapshot,
  HudSnapshot,
  InputCommand,
  LevelDefinition,
  ObjectiveDef,
  Participant,
  ParticipantControl,
  PhaseDefinition,
  PhaseEffect,
  PhaseIntroEvent,
  PickupKind,
  PickupSnapshot,
  ProjectileSnapshot,
  QualityLevel,
  RunSummary,
  SimEvent,
  SimPhase,
  SimSnapshot,
  TankSnapshot,
  TuningConfig,
  Vec2,
  WeaponId,
} from './types'

export type GameSimOptions = {
  level: LevelDefinition
  mode: GameModeDefinition
  participants: Participant[]
  seed?: number
  quality?: QualityLevel
  tuning?: DeepPartial<TuningConfig>
}

type InternalTank = TankSnapshot & {
  startX: number
  startZ: number
  fireCooldownTicks: number
}

type InternalProjectile = Omit<ProjectileSnapshot, 'heading'> & {
  speed: number
  dirX: number
  dirZ: number
  damage: number
  splashRadius: number
  staggerTicks: number
  ttlTicks: number
}

const ENEMY_KINDS: EnemyKind[] = ['skitter', 'perch', 'mini-boss', 'boss']

function fail(message: string): never {
  throw new Error(message)
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function mergeTuning<T>(base: T, overrides: unknown): T {
  if (!isRecord(overrides)) return base
  const result: Record<string, unknown> = { ...(base as Record<string, unknown>) }
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) continue
    const baseValue = result[key]
    if (isRecord(value) && isRecord(baseValue)) {
      result[key] = mergeTuning(baseValue, value)
    } else if (Array.isArray(value)) {
      result[key] = structuredClone(value)
    } else {
      result[key] = value
    }
  }
  return result as T
}

function validateEffects(effects: unknown, level: LevelDefinition, where: string): void {
  if (!Array.isArray(effects)) fail(`Invalid effects list in ${where}.`)
  for (const raw of effects) {
    const effect = raw as Partial<PhaseEffect> | null
    if (!isRecord(effect) || effect.type !== 'collapse-hero-building') {
      fail(`Unsupported phase effect type "${isRecord(effect) ? String(effect.type) : 'unknown'}" in ${where}.`)
    }
    const buildingIndex = effect.buildingIndex
    if (!isFiniteNumber(buildingIndex) || !Number.isInteger(buildingIndex) || buildingIndex < 0 || buildingIndex >= level.heroBuildings.length) {
      fail(`Hero building index out of range in ${where}: ${String(buildingIndex)}.`)
    }
  }
}

function validateObjective(objective: unknown, level: LevelDefinition, phaseId: string): void {
  if (!isRecord(objective)) fail(`Invalid objective in phase ${phaseId}.`)
  if (objective.type === 'destroy-quota') {
    if (!Array.isArray(objective.enemyKinds) || objective.enemyKinds.length === 0
      || objective.enemyKinds.some((kind) => !ENEMY_KINDS.includes(kind as EnemyKind))) {
      fail(`Invalid enemy kinds in destroy-quota objective in phase ${phaseId}.`)
    }
    if (!isFiniteNumber(objective.count) || objective.count <= 0) {
      fail(`Invalid kill count in destroy-quota objective in phase ${phaseId}.`)
    }
    return
  }
  if (objective.type === 'defeat-boss') {
    if (objective.bossKind !== 'mini-boss' && objective.bossKind !== 'boss') {
      fail(`Unsupported boss kind in defeat-boss objective in phase ${phaseId}.`)
    }
    if (!isFiniteNumber(objective.hp) || objective.hp <= 0) {
      fail(`Invalid boss hp in defeat-boss objective in phase ${phaseId}.`)
    }
    if (objective.escalateAtHpFraction !== undefined
      && (!isFiniteNumber(objective.escalateAtHpFraction) || objective.escalateAtHpFraction <= 0 || objective.escalateAtHpFraction >= 1)) {
      fail(`Invalid escalateAtHpFraction in defeat-boss objective in phase ${phaseId}.`)
    }
    if (objective.onEscalate !== undefined) {
      validateEffects(objective.onEscalate, level, `phase ${phaseId} onEscalate`)
    }
    return
  }
  fail(`Unsupported objective type "${String(objective.type)}" in phase ${phaseId}.`)
}

function validateSpawn(spawn: unknown, phaseId: string): void {
  if (!isRecord(spawn)) fail(`Invalid spawn definition in phase ${phaseId}.`)
  if (spawn.type === 'swarm') {
    const quota = spawn.quotaByKind as Record<string, unknown> | undefined
    if (!isRecord(quota) || !isFiniteNumber(quota.skitter) || quota.skitter < 0 || !isFiniteNumber(quota.perch) || quota.perch < 0) {
      fail(`Invalid swarm quotaByKind in phase ${phaseId}.`)
    }
    if (!isFiniteNumber(spawn.volatileChance) || spawn.volatileChance < 0 || spawn.volatileChance > 1) {
      fail(`Invalid volatileChance in phase ${phaseId}.`)
    }
    const cap = spawn.activeCap as Record<string, unknown> | undefined
    if (!isRecord(cap) || !isFiniteNumber(cap.high) || cap.high < 1 || !isFiniteNumber(cap.low) || cap.low < 1) {
      fail(`Invalid activeCap in phase ${phaseId}.`)
    }
    if (!isFiniteNumber(spawn.spawnIntervalTicks) || spawn.spawnIntervalTicks < 1) {
      fail(`Invalid spawnIntervalTicks in phase ${phaseId}.`)
    }
    return
  }
  if (spawn.type === 'boss') {
    if (spawn.bossKind !== 'mini-boss' && spawn.bossKind !== 'boss') {
      fail(`Unsupported boss kind in spawn for phase ${phaseId}.`)
    }
    const start = spawn.start as Partial<Vec2> | undefined
    if (!isRecord(start) || !isFiniteNumber(start.x) || !isFiniteNumber(start.z)) {
      fail(`Invalid boss start position in phase ${phaseId}.`)
    }
    return
  }
  fail(`Unsupported spawn type "${String(spawn.type)}" in phase ${phaseId}.`)
}

function validateLevel(level: LevelDefinition): void {
  if (!level || !Array.isArray(level.phases) || level.phases.length === 0) {
    fail('Level must define at least one phase.')
  }
  if (!Array.isArray(level.allyStarts)) fail('Level allyStarts must be an array.')
  if (!level.collision || !Array.isArray(level.collision.blockers)) fail('Level collision blockers must be an array.')
  for (const phase of level.phases) {
    if (!isRecord(phase) || typeof phase.id !== 'string' || !phase.id) fail('Each phase must have an id.')
    if (phase.onFail !== 'end-run') {
      fail(`Unsupported onFail rule "${String(phase.onFail)}" in phase ${phase.id}: first release only supports end-run.`)
    }
    if (!isRecord(phase.intro) || !isFiniteNumber(phase.intro.durationTicks) || phase.intro.durationTicks < 0) {
      fail(`Invalid intro duration in phase ${phase.id}.`)
    }
    if (!isFiniteNumber(phase.timerSec) || phase.timerSec <= 0) fail(`Invalid timer in phase ${phase.id}.`)
    if (!Array.isArray(phase.objectives) || phase.objectives.length === 0) {
      fail(`Phase ${phase.id} must define at least one objective.`)
    }
    for (const objective of phase.objectives) validateObjective(objective, level, phase.id)
    validateEffects(phase.onClear, level, `phase ${phase.id} onClear`)
    validateSpawn(phase.spawn, phase.id)
  }
}

function validateMode(mode: GameModeDefinition): void {
  if (!mode || mode.id !== 'pve' || mode.kind !== 'pve') {
    fail(`Unsupported mode "${String(mode?.id ?? 'unknown')}": first release only supports PvE.`)
  }
  if (mode.winCondition !== 'complete-level') {
    fail(`Unsupported win condition "${String(mode.winCondition)}": first release only supports complete-level.`)
  }
  if (mode.scoring !== 'pve') {
    fail(`Unsupported scoring "${String(mode.scoring)}": first release only supports PvE scoring.`)
  }
  if (mode.phases !== 'level-default') {
    fail('Unsupported phase selection: first release only supports level-default phases.')
  }
  if (mode.friendlyFire !== false) {
    fail('Unsupported mode setting: friendly fire must be off in the first release.')
  }
  if (!isRecord(mode.participants) || !Array.isArray(mode.participants.allowedControls)
    || mode.participants.allowedControls.length === 0
    || mode.participants.allowedControls.some((control) => control !== 'local-human' && control !== 'ai')) {
    fail('Unsupported participant control in mode: first release supports only local-human and ai.')
  }
  if (!isFiniteNumber(mode.participants.max) || mode.participants.max < 1 || !isFiniteNumber(mode.participants.min) || mode.participants.min < 0) {
    fail('Invalid participant limits in mode.')
  }
}

function validateParticipants(participants: Participant[], level: LevelDefinition, mode: GameModeDefinition): void {
  if (!Array.isArray(participants) || participants.length === 0) fail('At least one participant is required.')
  if (participants.length > mode.participants.max) {
    fail(`Too many participants: ${participants.length} exceeds mode maximum ${mode.participants.max}.`)
  }
  if (participants.length < mode.participants.min) {
    fail(`Not enough participants: ${participants.length} is below mode minimum ${mode.participants.min}.`)
  }
  const ids = new Set<string>()
  const slots = new Set<number>()
  let humanCount = 0
  let aiCount = 0
  for (const participant of participants) {
    if (!isRecord(participant) || typeof participant.id !== 'string' || !participant.id) fail('Participant is missing an id.')
    if (!Number.isInteger(participant.slot)) fail(`Invalid participant slot for ${participant.id}.`)
    if (ids.has(participant.id)) fail(`Duplicate participant id: ${participant.id}`)
    ids.add(participant.id)
    if (slots.has(participant.slot)) fail(`Duplicate participant slot: ${participant.slot}`)
    slots.add(participant.slot)
    if (participant.control !== 'local-human' && participant.control !== 'ai') {
      fail(`Unsupported participant control "${String(participant.control)}" for ${participant.id}: first release supports only local-human and ai players.`)
    }
    if (!mode.participants.allowedControls.includes(participant.control)) {
      fail(`Participant control "${participant.control}" is not allowed by the mode.`)
    }
    if (participant.control === 'local-human') humanCount += 1
    else aiCount += 1
  }
  if (humanCount < 1) fail('At least one local-human participant is required.')
  if (humanCount > 1) fail('Only one local-human participant is supported in this release.')
  if (aiCount !== level.allyStarts.length) {
    fail(`AI wingman count (${aiCount}) must match level allyStarts (${level.allyStarts.length}).`)
  }
}

export class GameSim {
  private readonly level: LevelDefinition
  private readonly mode: GameModeDefinition
  private readonly tuning: TuningConfig
  private readonly seed: number
  private readonly rng: SeededRng
  private readonly quality: QualityLevel
  private readonly wingman: WingmanController
  private readonly participantControls: Map<string, ParticipantControl>
  private tick = 0
  private phaseIndex = 0
  private phaseStage: 'intro' | 'playing' = 'intro'
  private introTicks = 0
  private introAnnounced = false
  private timerTicks = 0
  private score = 0
  private ended = false
  private result: RunSummary | null = null
  private tanks: InternalTank[] = []
  private enemies: SwarmEnemy[] = []
  private projectiles: InternalProjectile[] = []
  private pickups: PickupSnapshot[] = []
  private destructibles: DestructibleSnapshot[] = []
  private hazards: HazardSnapshot[] = []
  private swarm: SwarmDirector | null = null
  private boss: BossDirector | null = null
  private bossEscalated = false
  private bossThresholdsDropped = new Set<number>()
  private kills = 0
  private deaths = 0
  private allyDeaths = 0
  private phaseKills = 0
  private nextMilestoneIndex = 0
  private nextProjectileNumber = 1
  private nextPickupNumber = 1

  constructor(options: GameSimOptions) {
    validateMode(options.mode)
    validateLevel(options.level)
    validateParticipants(options.participants, options.level, options.mode)
    this.level = options.level
    this.mode = options.mode
    this.tuning = mergeTuning(DEFAULT_TUNING, options.tuning)
    this.seed = (options.seed ?? 1) >>> 0
    this.rng = new SeededRng(this.seed)
    this.quality = options.quality ?? 'high'
    this.wingman = new WingmanController({ tuning: this.tuning, rng: this.rng })
    this.participantControls = new Map(options.participants.map((participant) => [participant.id, participant.control]))
    this.tanks = this.seedTanks(options.participants)
    this.destructibles = createDestructibleSnapshots(this.level)
    this.enterPhaseIntro()
  }

  private seedTanks(participants: Participant[]): InternalTank[] {
    const tanks: InternalTank[] = []
    let allyIndex = 0
    for (const participant of participants) {
      if (participant.control === 'local-human') {
        tanks.push(this.createTank(participant, 'player', participant.displayName ?? 'Player', this.level.tankStart))
      } else {
        const start = this.level.allyStarts[allyIndex] ?? this.level.tankStart
        const name = participant.displayName ?? `Ally ${allyIndex + 1}`
        tanks.push(this.createTank(participant, 'ally', name, start))
        allyIndex += 1
      }
    }
    return tanks
  }

  private createTank(participant: Participant, role: 'player' | 'ally', displayName: string, start: Vec2): InternalTank {
    return {
      participantId: participant.id,
      role,
      displayName,
      x: start.x,
      z: start.z,
      heading: 0,
      hp: this.tuning.tank.maxHp,
      maxHp: this.tuning.tank.maxHp,
      alive: true,
      respawnTicks: 0,
      invulnTicks: 0,
      weapon: 'cannon',
      ammo: null,
      lockTargetId: null,
      startX: start.x,
      startZ: start.z,
      fireCooldownTicks: 0,
    }
  }

  private currentPhase(): PhaseDefinition {
    return this.level.phases[this.phaseIndex]!
  }

  private enterPhaseIntro(): void {
    const phase = this.currentPhase()
    this.phaseStage = 'intro'
    this.introTicks = phase.intro.durationTicks
    this.introAnnounced = false
    this.timerTicks = phase.timerSec * SIM_HZ
    this.swarm = null
    this.boss = null
    this.hazards = []
  }

  private enterPlayingPhase(events: SimEvent[]): void {
    const phase = this.currentPhase()
    this.phaseStage = 'playing'
    this.timerTicks = phase.timerSec * SIM_HZ
    this.phaseKills = 0
    this.nextMilestoneIndex = 0
    this.swarm = null
    this.boss = null
    this.bossEscalated = false
    this.bossThresholdsDropped.clear()
    this.hazards = []
    events.push({
      type: 'phase-started',
      phaseIndex: this.phaseIndex,
      phaseId: phase.id,
      timerTicks: this.timerTicks,
    })
    if (phase.spawn.type === 'swarm') {
      this.swarm = new SwarmDirector(phase.spawn, this.quality)
      return
    }
    const bossKind = phase.spawn.bossKind
    const objective = phase.objectives.find(
      (candidate): candidate is Extract<ObjectiveDef, { type: 'defeat-boss' }> =>
        candidate.type === 'defeat-boss' && candidate.bossKind === bossKind,
    ) ?? phase.objectives.find(
      (candidate): candidate is Extract<ObjectiveDef, { type: 'defeat-boss' }> => candidate.type === 'defeat-boss',
    )
    this.boss = new BossDirector({
      id: `boss-${this.phaseIndex}`,
      kind: bossKind,
      hp: objective?.hp ?? 1,
      start: phase.spawn.start,
      tuning: this.tuning,
    })
    this.spawnBossPickup(this.boss, events)
  }

  private phaseIntroEvent(): PhaseIntroEvent {
    const phase = this.currentPhase()
    return {
      type: 'phase-intro',
      phaseIndex: this.phaseIndex,
      phaseId: phase.id,
      title: phase.title,
      introText: phase.intro.text,
      durationTicks: phase.intro.durationTicks,
    }
  }

  private quotaRemaining(phase: PhaseDefinition): number | null {
    const objective = phase.objectives.find(
      (candidate): candidate is Extract<ObjectiveDef, { type: 'destroy-quota' }> => candidate.type === 'destroy-quota',
    )
    return objective ? Math.max(0, objective.count - this.phaseKills) : null
  }

  private bossMetrics(phase: PhaseDefinition): { hp: number | null; maxHp: number | null } {
    const objective = phase.objectives.find(
      (candidate): candidate is Extract<ObjectiveDef, { type: 'defeat-boss' }> => candidate.type === 'defeat-boss',
    )
    if (!objective) return { hp: null, maxHp: null }
    if (this.boss) return { hp: this.boss.hp, maxHp: this.boss.maxHp }
    return { hp: objective.hp, maxHp: objective.hp }
  }

  private snapshotPhase(): SimPhase {
    const phase = this.currentPhase()
    const boss = this.bossMetrics(phase)
    return {
      index: this.phaseIndex,
      id: phase.id,
      kind: phase.kind,
      stage: this.phaseStage,
      title: phase.title,
      timerTicks: this.timerTicks,
      quotaRemaining: this.quotaRemaining(phase),
      bossHp: boss.hp,
      bossMaxHp: boss.maxHp,
    }
  }

  private tankSnapshot(tank: InternalTank): TankSnapshot {
    return {
      participantId: tank.participantId,
      role: tank.role,
      displayName: tank.displayName,
      x: tank.x,
      z: tank.z,
      heading: tank.heading,
      hp: tank.hp,
      maxHp: tank.maxHp,
      alive: tank.alive,
      respawnTicks: tank.respawnTicks,
      invulnTicks: tank.invulnTicks,
      weapon: tank.weapon,
      ammo: tank.ammo,
      lockTargetId: tank.lockTargetId,
    }
  }

  private enemySnapshot(enemy: SwarmEnemy): EnemySnapshot {
    return {
      id: enemy.id,
      kind: enemy.kind,
      x: enemy.x,
      z: enemy.z,
      heading: enemy.heading,
      aimRadius: enemy.aimRadius,
      aimHeight: enemy.aimHeight,
      hp: enemy.hp,
      maxHp: enemy.maxHp,
      alive: enemy.alive,
      volatile: enemy.volatile,
    }
  }

  private projectileSnapshot(projectile: InternalProjectile): ProjectileSnapshot {
    return {
      id: projectile.id,
      ownerId: projectile.ownerId,
      ownerKind: projectile.ownerKind,
      weapon: projectile.weapon,
      x: projectile.x,
      y: projectile.y,
      z: projectile.z,
      heading: Math.atan2(projectile.dirX, -projectile.dirZ),
      targetId: projectile.targetId,
    }
  }

  private allEnemySnapshots(): EnemySnapshot[] {
    const snapshots = this.enemies.map((enemy) => this.enemySnapshot(enemy))
    if (this.boss?.alive) snapshots.push(this.boss.snapshot())
    return snapshots
  }

  private findLiveEnemy(id: string): EnemySnapshot | undefined {
    const swarmEnemy = this.enemies.find((enemy) => enemy.id === id && enemy.alive)
    if (swarmEnemy) return this.enemySnapshot(swarmEnemy)
    if (this.boss?.alive && this.boss.id === id) return this.boss.snapshot()
    return undefined
  }

  protected resolveCommands(
    commands: Readonly<Record<string, InputCommand>>,
    rectBlockers: readonly RectBlocker[],
  ): Readonly<Record<string, InputCommand>> {
    const resolved: Record<string, InputCommand> = {}
    const player = this.tanks.find((tank) => tank.role === 'player')!
    const snapshotTanks = this.tanks.map((tank) => this.tankSnapshot(tank))
    const playerSnapshot = snapshotTanks.find((tank) => tank.participantId === player.participantId)!
    for (const tank of this.tanks) {
      const explicit = commands[tank.participantId]
      if (explicit) {
        resolved[tank.participantId] = explicit
        continue
      }
      if (this.participantControls.get(tank.participantId) === 'ai') {
        resolved[tank.participantId] = this.wingman.computeCommand({
          participantId: tank.participantId,
          tank: this.tankSnapshot(tank),
          player: playerSnapshot,
          tanks: snapshotTanks,
          enemies: this.allEnemySnapshots(),
          hazards: this.hazards,
          arena: { width: this.level.arena.width, depth: this.level.arena.depth },
          tick: this.tick,
          blockers: this.level.collision.blockers,
          rectBlockers,
        })
      }
    }
    return resolved
  }

  private activeBuildingBlockers(): RectBlocker[] {
    const rects: RectBlocker[] = []
    for (const destructible of this.destructibles) {
      if (destructible.destroyed || destructible.kind !== 'hero-building') continue
      const def = this.level.heroBuildings[destructible.defIndex]
      if (!def) continue
      rects.push({ x: def.x, z: def.z, halfWidth: def.width / 2, halfDepth: def.depth / 2 })
    }
    return rects
  }

  step(commands: Readonly<Record<string, InputCommand>> = {}): SimEvent[] {
    const events: SimEvent[] = []
    if (this.ended) return events
    this.tick += 1

    if (this.phaseStage === 'intro') {
      if (!this.introAnnounced) {
        this.introAnnounced = true
        events.push(this.phaseIntroEvent())
      }
      this.introTicks -= 1
      if (this.introTicks <= 0) {
        this.enterPlayingPhase(events)
      }
      return events
    }

    this.timerTicks -= 1
    if (this.timerTicks <= 0) {
      this.endRunOver(events)
      return events
    }

    // Fixed deterministic tick order: (1) timers/invulnerability/cooldowns/respawns -> (2) command resolution
    // (missing AI participants filled by WingmanController) -> (3) movement -> (4) aiming/locks -> (5) tank firing
    // -> (6) projectile movement/hits (enemies, boss, destructibles) -> (7) boss attack state machine + hazards
    // -> (8) swarm spawning/enemy attacks -> (9) pickups (TTL + local-human collection) -> (10) objectives/phase clear.
    this.updateTankTimers(events)
    const buildingBlockers = this.activeBuildingBlockers()
    const resolved = this.resolveCommands(commands, buildingBlockers)

    for (const tank of this.tanks) {
      if (!tank.alive) continue
      const command = resolved[tank.participantId]
      if (!command) continue
      const moved = stepTankMovement(
        { x: tank.x, z: tank.z, heading: tank.heading },
        command,
        SIM_DT,
        this.tuning.tank,
        this.level.arena,
        this.level.collision.blockers,
        buildingBlockers,
      )
      tank.x = moved.x
      tank.z = moved.z
      tank.heading = moved.heading
    }
    const aliveTanks = this.tanks.filter((tank) => tank.alive)
    const playerIndex = aliveTanks.findIndex((tank) => tank.role === 'player')
    resolveTankTankOverlaps(
      aliveTanks,
      { halfWidth: this.tuning.tank.halfWidth, halfLength: this.tuning.tank.halfLength },
      this.level.arena,
      this.level.collision.blockers,
      buildingBlockers,
      playerIndex >= 0 ? playerIndex : undefined,
    )

    this.updateLocks(events)

    for (const tank of this.tanks) {
      if (!tank.alive) continue
      if (resolved[tank.participantId]?.fire) this.tryFireTank(tank, events)
    }

    this.updateProjectiles(events)
    this.updateBoss(events, buildingBlockers)
    this.updateSwarm(events, buildingBlockers)
    this.updatePickups(events)
    this.checkObjectives(events)

    return events
  }

  private updateTankTimers(events: SimEvent[]): void {
    for (const tank of this.tanks) {
      if (tank.invulnTicks > 0) tank.invulnTicks -= 1
      if (tank.fireCooldownTicks > 0) tank.fireCooldownTicks -= 1
      if (!tank.alive) {
        tank.respawnTicks -= 1
        if (tank.respawnTicks <= 0) this.respawnTank(tank, events)
      }
    }
  }

  private respawnTank(tank: InternalTank, events: SimEvent[]): void {
    tank.alive = true
    tank.hp = tank.maxHp
    tank.respawnTicks = 0
    tank.invulnTicks = this.tuning.tank.respawnInvulnTicks
    tank.x = tank.startX
    tank.z = tank.startZ
    tank.heading = 0
    tank.weapon = 'cannon'
    tank.ammo = null
    tank.lockTargetId = null
    tank.fireCooldownTicks = 0
    events.push({ type: 'tank-respawned', participantId: tank.participantId, x: tank.x, z: tank.z })
  }

  private destroyTank(tank: InternalTank, events: SimEvent[]): void {
    tank.alive = false
    tank.hp = 0
    tank.weapon = 'cannon'
    tank.ammo = null
    tank.fireCooldownTicks = 0
    if (tank.lockTargetId !== null) {
      tank.lockTargetId = null
      events.push({ type: 'lock-changed', targetId: null })
    }
    if (tank.role === 'player') {
      tank.respawnTicks = this.tuning.tank.playerRespawnTicks
      this.deaths += 1
      this.timerTicks = Math.max(0, this.timerTicks - this.tuning.tank.playerRespawnPenaltyTicks)
    } else {
      tank.respawnTicks = this.tuning.wingman.respawnTicks
      this.allyDeaths += 1
    }
    events.push({ type: 'tank-destroyed', participantId: tank.participantId, x: tank.x, z: tank.z })
  }

  protected damageTank(participantId: string, amount: number, events: SimEvent[], sourceId?: string): void {
    const tank = this.tanks.find((candidate) => candidate.participantId === participantId)
    if (!tank || !tank.alive || tank.invulnTicks > 0 || amount <= 0) return
    tank.hp = Math.max(0, tank.hp - amount)
    tank.invulnTicks = this.tuning.tank.hitInvulnTicks
    const damaged: SimEvent = { type: 'tank-damaged', participantId, hp: tank.hp }
    if (sourceId) damaged.sourceId = sourceId
    events.push(damaged)
    if (tank.hp <= 0) this.destroyTank(tank, events)
  }

  private updateLocks(events: SimEvent[]): void {
    for (const tank of this.tanks) {
      if (!tank.alive) {
        if (tank.lockTargetId !== null) {
          tank.lockTargetId = null
          events.push({ type: 'lock-changed', targetId: null })
        }
        continue
      }
      const next = selectLockTarget({
        tank: this.tankSnapshot(tank),
        enemies: this.allEnemySnapshots(),
        currentId: tank.lockTargetId,
        tuning: this.tuning,
      })
      if (next !== tank.lockTargetId) {
        tank.lockTargetId = next
        events.push({ type: 'lock-changed', targetId: next })
      }
    }
  }

  private tryFireTank(tank: InternalTank, events: SimEvent[]): void {
    if (tank.fireCooldownTicks > 0) return
    if (tank.ammo !== null && tank.ammo <= 0) {
      tank.weapon = 'cannon'
      tank.ammo = null
      return
    }
    const weapon: WeaponId = tank.weapon
    const spec = this.tuning.weapons[weapon]
    const target = tank.lockTargetId !== null ? this.findLiveEnemy(tank.lockTargetId) : undefined
    let dirX = Math.sin(tank.heading)
    let dirZ = -Math.cos(tank.heading)
    if (target) {
      const dx = target.x - tank.x
      const dz = target.z - tank.z
      const distance = Math.hypot(dx, dz)
      if (distance > 0) {
        dirX = dx / distance
        dirZ = dz / distance
      }
    }
    const id = `pr-${String(this.nextProjectileNumber++).padStart(5, '0')}`
    const y = 1.4
    this.projectiles.push({
      id,
      ownerId: tank.participantId,
      ownerKind: 'tank',
      weapon,
      x: tank.x,
      y,
      z: tank.z,
      targetId: target?.id ?? null,
      speed: spec.projectileSpeed,
      dirX,
      dirZ,
      damage: spec.damage,
      splashRadius: spec.splashRadius,
      staggerTicks: spec.staggerTicks,
      ttlTicks: 180,
    })
    events.push({ type: 'shot-fired', ownerId: tank.participantId, weapon, x: tank.x, y, z: tank.z })
    tank.fireCooldownTicks = spec.intervalTicks
    if (tank.ammo !== null) {
      tank.ammo -= 1
      if (tank.ammo <= 0) {
        tank.weapon = 'cannon'
        tank.ammo = null
      }
    }
  }

  private spawnEnemyProjectile(enemy: SwarmEnemy, targetParticipantId: string, events: SimEvent[]): void {
    const target = this.tanks.find((tank) => tank.participantId === targetParticipantId && tank.alive)
    if (!target) return
    const dx = target.x - enemy.x
    const dz = target.z - enemy.z
    const distance = Math.hypot(dx, dz)
    if (distance <= 0) return
    const spec = this.tuning.swarm.perch
    const id = `pr-${String(this.nextProjectileNumber++).padStart(5, '0')}`
    this.projectiles.push({
      id,
      ownerId: enemy.id,
      ownerKind: 'enemy',
      weapon: 'enemy',
      x: enemy.x,
      y: enemy.aimHeight,
      z: enemy.z,
      targetId: target.participantId,
      speed: spec.projectileSpeed,
      dirX: dx / distance,
      dirZ: dz / distance,
      damage: spec.damage,
      splashRadius: 0,
      staggerTicks: 0,
      ttlTicks: 240,
    })
    events.push({ type: 'shot-fired', ownerId: enemy.id, weapon: 'enemy', x: enemy.x, y: enemy.aimHeight, z: enemy.z })
  }

  private damageEnemy(enemy: SwarmEnemy, damage: number, events: SimEvent[]): void {
    if (!enemy.alive) return
    enemy.hp = Math.max(0, enemy.hp - damage)
    if (enemy.hp <= 0) this.destroyEnemy(enemy, events)
  }

  private destroyEnemy(enemy: SwarmEnemy, events: SimEvent[]): void {
    if (!enemy.alive) return
    enemy.alive = false
    const index = this.enemies.indexOf(enemy)
    if (index >= 0) this.enemies.splice(index, 1)
    const points = scoreForEnemyKill(enemy)
    this.score += points
    this.kills += 1
    const phase = this.currentPhase()
    const quota = phase.objectives.find(
      (objective): objective is Extract<ObjectiveDef, { type: 'destroy-quota' }> => objective.type === 'destroy-quota',
    )
    if (quota && quota.enemyKinds.includes(enemy.kind)) this.phaseKills += 1
    events.push({ type: 'enemy-killed', id: enemy.id, kind: enemy.kind, x: enemy.x, z: enemy.z, volatile: enemy.volatile, points })

    if (phase.spawn.type === 'swarm') {
      while (
        this.nextMilestoneIndex < this.tuning.swarm.rotaryMilestones.length
        && this.phaseKills >= this.tuning.swarm.rotaryMilestones[this.nextMilestoneIndex]!
      ) {
        this.spawnPickup('rotary', enemy.x, enemy.z, events)
        this.nextMilestoneIndex += 1
      }
    }

    if (enemy.volatile) {
      const radius = this.tuning.swarm.volatile.chainRadius
      events.push({ type: 'explosion', x: enemy.x, y: 1, z: enemy.z, radius })
      const nearby = this.enemies.filter(
        (other) => other.alive && Math.hypot(other.x - enemy.x, other.z - enemy.z) <= radius,
      )
      for (const other of nearby) this.destroyEnemy(other, events)
    }
  }

  protected spawnPickup(kind: PickupKind, x: number, z: number, events: SimEvent[]): void {
    const id = `pk-${String(this.nextPickupNumber++).padStart(4, '0')}`
    this.pickups.push({ id, kind, x, z, ttlTicks: this.tuning.pickups.ttlTicks })
    events.push({ type: 'pickup-spawned', id, kind, x, z })
  }

  private spawnBossPickup(boss: BossDirector, events: SimEvent[]): void {
    const halfW = this.level.arena.width / 2
    const halfD = this.level.arena.depth / 2
    const margin = Math.min(2.5, halfW, halfD)
    const minX = -halfW + margin
    const maxX = halfW - margin
    const minZ = -halfD + margin
    const maxZ = halfD - margin
    const clampX = (value: number) => Math.max(minX, Math.min(maxX, value))
    const clampZ = (value: number) => Math.max(minZ, Math.min(maxZ, value))

    let nearestTank: TankSnapshot | null = null
    let nearestDistance = Number.POSITIVE_INFINITY
    for (const tank of this.tanks) {
      if (!tank.alive) continue
      const distance = Math.hypot(tank.x - boss.x, tank.z - boss.z)
      if (
        distance < nearestDistance
        || (distance === nearestDistance && nearestTank && tank.participantId < nearestTank.participantId)
      ) {
        nearestTank = tank
        nearestDistance = distance
      }
    }

    let dirX = 0
    let dirZ = 1
    if (nearestTank && nearestDistance > 1e-6) {
      dirX = (nearestTank.x - boss.x) / nearestDistance
      dirZ = (nearestTank.z - boss.z) / nearestDistance
    } else if (Math.hypot(boss.x, boss.z) > 1e-6) {
      const centerDistance = Math.hypot(boss.x, boss.z)
      dirX = -boss.x / centerDistance
      dirZ = -boss.z / centerDistance
    }

    const offset = boss.aimRadius + 2.5
    const baseAngle = Math.atan2(dirZ, dirX)
    const angleOffsets = [0, Math.PI / 4, -Math.PI / 4, Math.PI / 2, -Math.PI / 2, (3 * Math.PI) / 4, (-3 * Math.PI) / 4, Math.PI]
    const isClear = (x: number, z: number): boolean => {
      if (Math.hypot(x - boss.x, z - boss.z) < boss.aimRadius + 1.5) return false
      for (const destructible of this.destructibles) {
        if (destructible.destroyed) continue
        const def = getDestructibleDef(this.level, destructible)
        if (def && isPointInDestructible(destructible, def, x, z, 1.5)) return false
      }
      return true
    }

    let chosen: { x: number; z: number } | null = null
    let fallback: { x: number; z: number; clearance: number } | null = null
    for (const angleOffset of angleOffsets) {
      const angle = baseAngle + angleOffset
      const x = clampX(boss.x + Math.cos(angle) * offset)
      const z = clampZ(boss.z + Math.sin(angle) * offset)
      const clearance = Math.hypot(x - boss.x, z - boss.z)
      if (!fallback || clearance > fallback.clearance) fallback = { x, z, clearance }
      if (isClear(x, z)) {
        chosen = { x, z }
        break
      }
    }
    const point = chosen ?? fallback ?? { x: clampX(boss.x), z: clampZ(boss.z) }
    const snap = (value: number) => (Math.abs(value) < 1e-9 ? 0 : value)
    this.spawnPickup('siege-rocket', snap(point.x), snap(point.z), events)
  }

  private applyExplosion(
    x: number,
    y: number,
    z: number,
    radius: number,
    damage: number,
    events: SimEvent[],
    excludeId?: string,
  ): void {
    events.push({ type: 'explosion', x, y, z, radius })
    const targets = this.allEnemySnapshots().filter(
      (enemy) => enemy.alive && enemy.id !== excludeId && Math.hypot(enemy.x - x, enemy.z - z) <= radius,
    )
    for (const target of targets) this.damageEnemyById(target.id, damage, events)
    this.damageDestructiblesInRadius(x, z, radius, damage, events)
  }

  private damageEnemyById(id: string, damage: number, events: SimEvent[], staggerTicks = 0): void {
    if (this.boss && this.boss.id === id) {
      this.damageBoss(damage, events, staggerTicks)
      return
    }
    const enemy = this.enemies.find((candidate) => candidate.id === id && candidate.alive)
    if (enemy) this.damageEnemy(enemy, damage, events)
  }

  private damageBoss(amount: number, events: SimEvent[], staggerTicks = 0): void {
    const boss = this.boss
    if (!boss || !boss.alive || amount <= 0) return
    const prevFraction = boss.hp / boss.maxHp
    boss.applyDamage(amount)
    const newFraction = boss.hp / boss.maxHp

    if (boss.alive && staggerTicks > 0) {
      boss.stagger(staggerTicks)
      events.push({ type: 'boss-staggered', id: boss.id, ticks: staggerTicks })
      this.hazards = boss.hazardSnapshots
    }

    const phase = this.currentPhase()
    for (const objective of phase.objectives) {
      if (objective.type !== 'defeat-boss' || objective.bossKind !== boss.kind) continue
      const threshold = objective.escalateAtHpFraction
      if (threshold !== undefined && !this.bossEscalated && prevFraction > threshold && newFraction <= threshold + 1e-9) {
        this.bossEscalated = true
        boss.enterPhaseTwo()
        if (objective.onEscalate) this.applyPhaseEffects(objective.onEscalate, events)
      }
      break
    }

    if (boss.alive) {
      const thresholds = boss.kind === 'mini-boss'
        ? this.tuning.miniBoss.pickupThresholds
        : this.tuning.boss.pickupThresholds
      for (const threshold of thresholds) {
        if (this.bossThresholdsDropped.has(threshold)) continue
        if (newFraction <= threshold + 1e-9) {
          this.bossThresholdsDropped.add(threshold)
          this.spawnBossPickup(boss, events)
        }
      }
    } else {
      this.score += scoreForBossDefeat(boss.kind)
      events.push({ type: 'explosion', x: boss.x, y: Math.min(boss.aimHeight, 3), z: boss.z, radius: 8 })
      this.hazards = []
    }
  }

  private hitEnemyWithProjectile(projectile: InternalProjectile, target: EnemySnapshot, events: SimEvent[]): void {
    projectile.x = target.x
    projectile.z = target.z
    this.damageEnemyById(target.id, projectile.damage, events, projectile.staggerTicks)
    if (projectile.splashRadius > 0) {
      this.applyExplosion(projectile.x, projectile.y, projectile.z, projectile.splashRadius, projectile.damage, events, target.id)
    }
  }

  private isOutsideArena(x: number, z: number): boolean {
    return Math.abs(x) > this.level.arena.width / 2 + 2 || Math.abs(z) > this.level.arena.depth / 2 + 2
  }

  private updateProjectiles(events: SimEvent[]): void {
    const remaining: InternalProjectile[] = []
    for (const projectile of this.projectiles) {
      projectile.ttlTicks -= 1
      if (projectile.ttlTicks <= 0) continue
      const step = projectile.speed * SIM_DT

      if (projectile.ownerKind === 'tank') {
        const target = projectile.targetId !== null ? this.findLiveEnemy(projectile.targetId) : undefined
        if (target) {
          const dx = target.x - projectile.x
          const dz = target.z - projectile.z
          const distance = Math.hypot(dx, dz)
          if (distance <= step + Math.max(0.4, target.aimRadius)) {
            this.hitEnemyWithProjectile(projectile, target, events)
            continue
          }
          if (distance > 0) {
            projectile.dirX = dx / distance
            projectile.dirZ = dz / distance
          }
        } else {
          projectile.targetId = null
        }
        projectile.x += projectile.dirX * step
        projectile.z += projectile.dirZ * step
        if (this.isOutsideArena(projectile.x, projectile.z)) continue
        const blockingDestructible = this.findDestructibleAt(projectile.x, projectile.z)
        if (blockingDestructible) {
          if (projectile.splashRadius > 0) {
            this.applyExplosion(projectile.x, projectile.y, projectile.z, projectile.splashRadius, projectile.damage, events)
          } else {
            this.damageDestructible(blockingDestructible, projectile.damage, events)
          }
          continue
        }
        remaining.push(projectile)
      } else {
        projectile.x += projectile.dirX * step
        projectile.z += projectile.dirZ * step
        let hitTank: InternalTank | null = null
        const tankShape = { halfWidth: this.tuning.tank.halfWidth, halfLength: this.tuning.tank.halfLength }
        for (const tank of this.tanks) {
          if (!tank.alive) continue
          if (closestPointOnBox(tank, tankShape, projectile.x, projectile.z).distance <= 0.6) {
            hitTank = tank
            break
          }
        }
        if (hitTank) {
          this.damageTank(hitTank.participantId, projectile.damage, events, projectile.ownerId)
          continue
        }
        if (this.isOutsideArena(projectile.x, projectile.z)) continue
        remaining.push(projectile)
      }
    }
    this.projectiles = remaining
  }

  private updateBoss(events: SimEvent[], rectBlockers: readonly RectBlocker[]): void {
    if (!this.boss) {
      this.hazards = []
      return
    }
    this.boss.update({
      tanks: this.tanks.map((tank) => this.tankSnapshot(tank)),
      arena: { width: this.level.arena.width, depth: this.level.arena.depth },
      rng: this.rng,
      events,
      damageTank: (participantId, damage, sourceId) => this.damageTank(participantId, damage, events, sourceId),
      rectBlockers,
    })
    this.hazards = this.boss.hazardSnapshots
  }

  private damageDestructible(destructible: DestructibleSnapshot, damage: number, events: SimEvent[]): void {
    if (destructible.destroyed || damage <= 0) return
    const def = getDestructibleDef(this.level, destructible)
    if (!def) return
    if (destructible.kind === 'prop') {
      destructible.hp = Math.max(0, destructible.hp - damage)
      if (destructible.hp <= 0) {
        destructible.hp = 0
        destructible.destroyed = true
        const points = scoreForPropDestruction()
        this.score += points
        events.push({
          type: 'prop-destroyed',
          id: destructible.id,
          defIndex: destructible.defIndex,
          x: destructible.x,
          z: destructible.z,
          points,
        })
      }
      return
    }
    if (def.kind === 'hero-building' && def.def.collapse === 'on-damage') {
      destructible.hp = Math.max(0, destructible.hp - damage)
      if (destructible.hp <= 0) this.collapseBuilding(destructible.defIndex, events)
    }
  }

  private collapseBuilding(buildingIndex: number, events: SimEvent[]): void {
    const building = this.destructibles.find(
      (destructible) => destructible.kind === 'hero-building' && destructible.defIndex === buildingIndex,
    )
    if (!building || building.destroyed) return
    building.hp = 0
    building.destroyed = true
    const points = scoreForHeroBuildingCollapse()
    this.score += points
    events.push({
      type: 'building-collapsed',
      id: building.id,
      defIndex: buildingIndex,
      x: building.x,
      z: building.z,
      points,
    })
  }

  private applyPhaseEffects(effects: PhaseEffect[], events: SimEvent[]): void {
    for (const effect of effects) {
      if (effect.type === 'collapse-hero-building') {
        this.collapseBuilding(effect.buildingIndex, events)
      }
    }
  }

  private findDestructibleAt(x: number, z: number): DestructibleSnapshot | null {
    for (const destructible of this.destructibles) {
      if (destructible.destroyed) continue
      const def = getDestructibleDef(this.level, destructible)
      if (def && isPointInDestructible(destructible, def, x, z, 0.25)) return destructible
    }
    return null
  }

  private damageDestructiblesInRadius(x: number, z: number, radius: number, damage: number, events: SimEvent[]): void {
    for (const destructible of [...this.destructibles]) {
      if (destructible.destroyed) continue
      const def = getDestructibleDef(this.level, destructible)
      if (!def) continue
      if (distanceToDestructible(destructible, def, x, z) <= radius) {
        this.damageDestructible(destructible, damage, events)
      }
    }
  }

  private updateSwarm(events: SimEvent[], rectBlockers: readonly RectBlocker[]): void {
    const phase = this.currentPhase()
    if (phase.spawn.type !== 'swarm' || !this.swarm) return
    this.swarm.stepSpawn({ enemies: this.enemies, rng: this.rng, level: this.level, tuning: this.tuning })
    this.swarm.updateEnemies({
      enemies: this.enemies,
      tanks: this.tanks,
      dt: SIM_DT,
      tuning: this.tuning,
      arena: { width: this.level.arena.width, depth: this.level.arena.depth },
      callbacks: {
        damageTank: (participantId, damage, sourceId) => this.damageTank(participantId, damage, events, sourceId),
        fireEnemyProjectile: (enemy, targetParticipantId) => this.spawnEnemyProjectile(enemy, targetParticipantId, events),
        enemyAttack: (enemy, attack) => events.push({ type: 'enemy-attack', id: enemy.id, attack }),
      },
      rectBlockers,
    })
  }

  private updatePickups(events: SimEvent[]): void {
    const remaining: PickupSnapshot[] = []
    for (const pickup of this.pickups) {
      pickup.ttlTicks -= 1
      if (pickup.ttlTicks <= 0) continue
      let collected = false
      for (const tank of this.tanks) {
        if (tank.role !== 'player' || !tank.alive) continue
        if (Math.hypot(tank.x - pickup.x, tank.z - pickup.z) <= this.tuning.pickups.radius) {
          applyPickup(tank, pickup.kind, this.tuning)
          events.push({ type: 'pickup-collected', id: pickup.id, kind: pickup.kind })
          collected = true
          break
        }
      }
      if (!collected) remaining.push(pickup)
    }
    this.pickups = remaining
  }

  private endRunOver(events: SimEvent[]): void {
    if (this.ended) return
    this.timerTicks = 0
    this.ended = true
    const phase = this.currentPhase()
    this.result = {
      outcome: 'run-over',
      score: this.score,
      phaseId: phase.id,
      phaseIndex: this.phaseIndex,
      kills: this.kills,
      durationTicks: this.tick,
      deaths: this.deaths,
      allyDeaths: this.allyDeaths,
    }
    events.push({ type: 'run-ended', result: { ...this.result } })
  }

  private checkObjectives(events: SimEvent[]): void {
    if (this.ended) return
    // A player respawn penalty can bring the timer to zero mid-tick; timeout still wins the tie
    // against a quota/boss clear that happens later in the same tick.
    if (this.timerTicks <= 0) {
      this.endRunOver(events)
      return
    }
    const phase = this.currentPhase()
    let allMet = true
    for (const objective of phase.objectives) {
      if (objective.type === 'destroy-quota') {
        if (this.phaseKills < objective.count) {
          allMet = false
          break
        }
      } else if (objective.type === 'defeat-boss') {
        const defeated = this.boss !== null && this.boss.kind === objective.bossKind && !this.boss.alive
        if (!defeated) {
          allMet = false
          break
        }
      }
    }
    if (allMet) this.completePhase(events)
  }

  protected completePhase(events: SimEvent[]): void {
    if (this.ended) return
    const phase = this.currentPhase()
    this.applyPhaseEffects(phase.onClear, events)
    const isFinal = this.phaseIndex >= this.level.phases.length - 1
    const timeBonus = timeBonusFor(this.timerTicks)
    const clearBonus = phaseClearBonus(isFinal)
    this.score += timeBonus + clearBonus
    events.push({
      type: 'phase-cleared',
      phaseIndex: this.phaseIndex,
      phaseId: phase.id,
      timeBonus,
      clearBonus,
      score: this.score,
    })

    this.enemies = []
    this.projectiles = []
    this.pickups = []
    this.hazards = []
    this.swarm = null
    this.boss = null
    this.bossEscalated = false
    this.bossThresholdsDropped.clear()
    this.resetTanks()
    this.phaseKills = 0
    this.nextMilestoneIndex = 0

    if (!isFinal) {
      this.phaseIndex += 1
      this.enterPhaseIntro()
      this.introAnnounced = true
      events.push(this.phaseIntroEvent())
    } else {
      this.score += winBonus()
      this.ended = true
      this.result = {
        outcome: 'win',
        score: this.score,
        phaseId: phase.id,
        phaseIndex: this.phaseIndex,
        kills: this.kills,
        durationTicks: this.tick,
        deaths: this.deaths,
        allyDeaths: this.allyDeaths,
      }
      events.push({ type: 'run-ended', result: { ...this.result } })
    }
  }

  private resetTanks(): void {
    for (const tank of this.tanks) {
      tank.x = tank.startX
      tank.z = tank.startZ
      tank.heading = 0
      tank.hp = tank.maxHp
      tank.alive = true
      tank.respawnTicks = 0
      tank.invulnTicks = 0
      tank.weapon = 'cannon'
      tank.ammo = null
      tank.lockTargetId = null
      tank.fireCooldownTicks = 0
    }
  }

  getSnapshot(): SimSnapshot {
    return {
      tick: this.tick,
      seed: this.seed,
      quality: this.quality,
      phaseIndex: this.phaseIndex,
      phase: this.snapshotPhase(),
      tanks: this.tanks.map((tank) => this.tankSnapshot(tank)),
      enemies: this.allEnemySnapshots(),
      projectiles: this.projectiles.map((projectile) => this.projectileSnapshot(projectile)),
      pickups: this.pickups.map((pickup) => ({ ...pickup })),
      destructibles: this.destructibles.map((destructible) => ({ ...destructible })),
      hazards: this.hazards.map((hazard) => ({ ...hazard })),
      score: this.score,
      ended: this.ended,
      result: this.result ? { ...this.result } : null,
    }
  }

  getHud(): HudSnapshot {
    const player = this.tanks.find((tank) => tank.role === 'player')!
    const phase = this.currentPhase()
    const boss = this.bossMetrics(phase)
    return {
      score: this.score,
      phaseIndex: this.phaseIndex,
      phaseCount: this.level.phases.length,
      phaseKind: phase.kind,
      phaseLabel: phase.title,
      stage: this.ended ? 'results' : this.phaseStage,
      timerTicks: this.timerTicks,
      quotaRemaining: this.quotaRemaining(phase),
      bossHp: boss.hp,
      bossMaxHp: boss.maxHp,
      tankHp: player.hp,
      tankMaxHp: player.maxHp,
      alive: player.alive,
      weapon: player.weapon,
      ammo: player.ammo,
      lockTargetId: player.lockTargetId,
      allies: this.tanks
        .filter((tank) => tank.role === 'ally')
        .map((tank) => ({
          participantId: tank.participantId,
          name: tank.displayName,
          hp: tank.hp,
          maxHp: tank.maxHp,
          alive: tank.alive,
          respawnTicks: tank.respawnTicks,
        })),
    }
  }

  getResult(): RunSummary | null {
    return this.result ? { ...this.result } : null
  }
}

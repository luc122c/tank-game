import { DEFAULT_TUNING, SCORE_VALUES, SIM_DT, SIM_HZ } from './config'
import { SeededRng } from './rng'
import { stepTankMovement } from './systems/movement'
import type {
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
  PhaseDefinition,
  PhaseEffect,
  PhaseIntroEvent,
  PickupSnapshot,
  ProjectileSnapshot,
  QualityLevel,
  RunSummary,
  SimEvent,
  SimPhase,
  SimSnapshot,
  SpawnDef,
  TankSnapshot,
  TuningConfig,
  Vec2,
} from './types'

export type GameSimOptions = {
  level: LevelDefinition
  mode: GameModeDefinition
  participants: Participant[]
  seed?: number
  quality?: QualityLevel
  tuning?: Partial<TuningConfig>
}

type InternalTank = TankSnapshot & { startX: number; startZ: number }

type PhaseRuntime = {
  index: number
  def: PhaseDefinition
  stage: 'intro' | 'playing'
  introTicks: number
  introAnnounced: boolean
  timerTicks: number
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
  private readonly rng: SeededRng
  private readonly quality: QualityLevel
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
  private enemies: EnemySnapshot[] = []
  private projectiles: ProjectileSnapshot[] = []
  private pickups: PickupSnapshot[] = []
  private destructibles: DestructibleSnapshot[] = []
  private hazards: HazardSnapshot[] = []
  private kills = 0
  private deaths = 0
  private allyDeaths = 0
  private phaseKills = 0
  private bossHp: number | null = null

  constructor(options: GameSimOptions) {
    validateMode(options.mode)
    validateLevel(options.level)
    validateParticipants(options.participants, options.level, options.mode)
    this.level = options.level
    this.mode = options.mode
    this.tuning = mergeTuning(DEFAULT_TUNING, options.tuning)
    this.rng = new SeededRng(options.seed ?? 1)
    this.quality = options.quality ?? 'high'
    this.tanks = this.seedTanks(options.participants)
    this.destructibles = this.seedDestructibles()
    this.enterPhaseIntro()
  }

  private seedTanks(participants: Participant[]): InternalTank[] {
    const tanks: InternalTank[] = []
    let allyIndex = 0
    for (const participant of participants) {
      if (participant.control === 'local-human') {
        const start = this.level.tankStart
        tanks.push(this.createTank(participant, 'player', participant.displayName ?? 'Player', start))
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
    }
  }

  private seedDestructibles(): DestructibleSnapshot[] {
    const props = this.level.props.map((prop, index): DestructibleSnapshot => ({
      id: prop.id,
      kind: 'prop',
      defIndex: index,
      x: prop.x,
      z: prop.z,
      hp: prop.hp,
      maxHp: prop.hp,
      destroyed: false,
    }))
    const buildings = this.level.heroBuildings.map((building, index): DestructibleSnapshot => ({
      id: building.id,
      kind: 'hero-building',
      defIndex: index,
      x: building.x,
      z: building.z,
      hp: building.hp,
      maxHp: building.hp,
      destroyed: false,
    }))
    return [...props, ...buildings]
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
    return { hp: this.bossHp ?? objective.hp, maxHp: objective.hp }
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
        const phase = this.currentPhase()
        this.phaseStage = 'playing'
        this.timerTicks = phase.timerSec * SIM_HZ
        events.push({
          type: 'phase-started',
          phaseIndex: this.phaseIndex,
          phaseId: phase.id,
          timerTicks: this.timerTicks,
        })
      }
      return events
    }

    this.timerTicks -= 1
    if (this.timerTicks <= 0) {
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
      return events
    }

    // Fixed order for this tick: (1) AI command fill (Task 7B) -> (2) movement -> (3) aiming/combat/systems
    // (Tasks 7, 7B, 8) -> (4) objective completion. Timer and end checks above always run first.
    for (const tank of this.tanks) {
      const command = commands[tank.participantId]
      if (!command || !tank.alive) continue
      const moved = stepTankMovement(
        { x: tank.x, z: tank.z, heading: tank.heading },
        command,
        SIM_DT,
        this.tuning.tank,
        this.level.arena,
        this.level.collision.blockers,
      )
      tank.x = moved.x
      tank.z = moved.z
      tank.heading = moved.heading
    }

    return events
  }

  protected completePhase(events: SimEvent[]): void {
    if (this.ended) return
    const phase = this.currentPhase()
    const isFinal = this.phaseIndex >= this.level.phases.length - 1
    const timeBonus = Math.floor(this.timerTicks / 60) * SCORE_VALUES.timeBonusPerSecond
    const clearBonus = isFinal ? 0 : SCORE_VALUES.phaseClear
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
    this.resetTanks()
    this.bossHp = null
    this.phaseKills = 0

    if (!isFinal) {
      this.phaseIndex += 1
      this.enterPhaseIntro()
      events.push(this.phaseIntroEvent())
    } else {
      this.score += SCORE_VALUES.winBonus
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
    }
  }

  getSnapshot(): SimSnapshot {
    return {
      tick: this.tick,
      phaseIndex: this.phaseIndex,
      phase: this.snapshotPhase(),
      tanks: this.tanks.map((tank): TankSnapshot => ({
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
      })),
      enemies: this.enemies.map((enemy) => ({ ...enemy })),
      projectiles: this.projectiles.map((projectile) => ({ ...projectile })),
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

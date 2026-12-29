import { CITY_LEVEL } from './levels/city'
import { PVE_MODE, createSquadParticipants } from './modes/pve'
import { GameSim } from './state'
import { InputManager } from './input'
import type { InputAction } from './input'
import { GameLoop } from './loop'
import type { HudSnapshot, LevelDefinition, QualityLevel, RunSummary, SimEvent, SimSnapshot } from './types'

export interface RuntimeRenderer {
  init(level: LevelDefinition, onProgress?: (fraction: number) => void): Promise<void>
  sync(snapshot: SimSnapshot, events: SimEvent[]): void
  reset?(): void
  render(alpha: number): void
  resize(width: number, height: number, dpr: number): void
  setQuality(quality: QualityLevel): void
  setReducedMotion?(reducedMotion: boolean): void
  dispose(): void
}

export interface RuntimeAudio {
  unlock(): Promise<void>
  play(event: SimEvent): void
  setVolumes(sfx: number, music: number): void
  setMusic(active: boolean): void
  dispose(): void
}

export type RuntimeAdapters = {
  createRenderer(canvas: HTMLCanvasElement, opts: { quality: QualityLevel; reducedMotion: boolean; forceWebGL?: boolean }): RuntimeRenderer
  createAudio(): RuntimeAudio
}

export type GameCallbacks = {
  onHud: (hud: HudSnapshot) => void
  onResult: (result: RunSummary) => void
  onPause: (paused: boolean) => void
  onLoading: (progress: number | null) => void
}

export function randomSimSeed(): number {
  const cryptoApi = globalThis.crypto
  if (cryptoApi && typeof cryptoApi.getRandomValues === 'function') {
    const values = new Uint32Array(1)
    cryptoApi.getRandomValues(values)
    return values[0]! >>> 0
  }
  return ((Date.now() ^ Math.floor(Math.random() * 0x100000000)) >>> 0)
}

export type GameOptions = {
  canvas: HTMLCanvasElement
  quality: QualityLevel
  seedSource?: () => number
  reducedMotion: boolean
  sfxVolume: number
  musicVolume: number
  adapters: RuntimeAdapters
  callbacks: GameCallbacks
  now?: () => number
  raf?: (callback: (time: number) => void) => number
  cancelRaf?: (id: number) => void
  inputTarget?: EventTarget | null
  gamepadProvider?: () => (Gamepad | null)[]
  canResume?: () => boolean
}

const IMMEDIATE_HUD_EVENTS = new Set<SimEvent['type']>([
  'phase-intro',
  'phase-started',
  'phase-cleared',
  'run-ended',
  'pickup-spawned',
  'pickup-collected',
  'lock-changed',
  'tank-destroyed',
  'tank-respawned',
])

export class Game {
  private readonly options: GameOptions
  private readonly renderer: RuntimeRenderer
  private readonly audio: RuntimeAudio
  private readonly input: InputManager
  private readonly loop: GameLoop
  private sim: GameSim
  private prepared = false
  private running = false
  private paused = false
  private destroyed = false
  private resultReported = false
  private ticksSinceHud = 0
  private sfxVolume: number
  private musicVolume: number
  private quality: QualityLevel
  private reducedMotion: boolean

  constructor(options: GameOptions) {
    this.options = options
    this.quality = options.quality
    this.reducedMotion = options.reducedMotion
    this.sfxVolume = options.sfxVolume
    this.musicVolume = options.musicVolume
    this.renderer = options.adapters.createRenderer(options.canvas, {
      quality: options.quality,
      reducedMotion: options.reducedMotion,
    })
    this.audio = options.adapters.createAudio()
    this.audio.setVolumes(this.sfxVolume, this.musicVolume)
    this.input = new InputManager({
      target: options.inputTarget !== undefined
        ? options.inputTarget
        : (typeof window !== 'undefined' ? window : null),
      gamepadProvider: options.gamepadProvider,
    })
    this.loop = new GameLoop({
      onTick: () => this.handleTick(),
      onRender: (alpha) => this.handleRender(alpha),
      now: options.now,
      raf: options.raf,
      cancelRaf: options.cancelRaf,
    })
    this.sim = this.makeSim()
  }

  private makeSim(): GameSim {
    const seed = (this.options.seedSource ?? randomSimSeed)() >>> 0
    return new GameSim({
      level: CITY_LEVEL,
      mode: PVE_MODE,
      participants: createSquadParticipants(),
      seed,
      quality: this.quality,
    })
  }

  async prepare(): Promise<void> {
    if (this.prepared) return
    if (this.destroyed) throw new Error('The game has been destroyed.')
    this.options.callbacks.onLoading(null)
    try {
      await this.renderer.init(CITY_LEVEL, (fraction) => {
        this.options.callbacks.onLoading(fraction)
      })
      this.prepared = true
    } catch (error) {
      throw new Error('Could not load the game. Please try again.', { cause: error })
    }
  }

  start(): void {
    if (!this.prepared || this.destroyed || this.running) return
    this.input.attach()
    this.input.clear()
    void this.audio.unlock()
    this.audio.setMusic(true)
    this.running = true
    this.paused = false
    this.resultReported = false
    this.ticksSinceHud = 0
    this.loop.start()
  }

  restart(): void {
    if (!this.prepared || this.destroyed) return
    this.loop.stop()
    this.renderer.reset?.()
    this.sim = this.makeSim()
    this.input.detachResume()
    this.input.attach()
    this.input.clear()
    this.resultReported = false
    this.ticksSinceHud = 0
    this.running = true
    this.paused = false
    void this.audio.unlock()
    this.audio.setMusic(true)
    this.loop.start()
  }

  pause(): void {
    if (!this.running || this.paused || this.destroyed) return
    this.paused = true
    this.input.clear()
    this.input.detach()
    this.input.attachResume(() => {
      if (this.paused && this.running && !this.destroyed && this.canResume()) this.resume()
    })
    this.loop.setPaused(true)
    this.audio.setMusic(false)
    this.options.callbacks.onPause(true)
  }

  resume(): void {
    if (!this.running || !this.paused || this.destroyed) return
    this.paused = false
    this.input.detachResume()
    this.input.attach()
    this.input.clear()
    void this.audio.unlock()
    this.audio.setMusic(true)
    this.loop.setPaused(false)
    this.options.callbacks.onPause(false)
  }

  setQuality(quality: QualityLevel): void {
    this.quality = quality
    this.renderer.setQuality(quality)
  }

  setVolumes(sfx: number, music: number): void {
    this.sfxVolume = sfx
    this.musicVolume = music
    this.audio.setVolumes(sfx, music)
  }

  setReducedMotion(value: boolean): void {
    this.reducedMotion = value
    this.renderer.setReducedMotion?.(value)
  }

  resize(width: number, height: number, dpr = 1): void {
    if (this.destroyed) return
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return
    const ratio = Number.isFinite(dpr) && dpr > 0 ? dpr : 1
    this.renderer.resize(width, height, ratio)
  }

  setTouch(action: InputAction, pressed: boolean): void {
    this.input.setTouch(action, pressed)
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    this.running = false
    this.paused = false
    this.loop.stop()
    this.input.detachResume()
    this.input.detach()
    this.input.clear()
    this.audio.setMusic(false)
    this.audio.dispose()
    this.renderer.dispose()
  }

  private handleTick(): void {
    if (!this.running || this.paused || this.destroyed) return
    const polled = this.input.poll()
    if (polled.pausePressed) {
      this.pause()
      return
    }
    const events = this.sim.step({ p0: polled.command })
    const snapshot = this.sim.getSnapshot()
    this.renderer.sync(snapshot, events)
    for (const event of events) this.audio.play(event)

    this.ticksSinceHud += 1
    const immediate = events.some((event) => IMMEDIATE_HUD_EVENTS.has(event.type))
    if (this.ticksSinceHud >= 6 || immediate) {
      this.ticksSinceHud = 0
      this.options.callbacks.onHud(this.sim.getHud())
    }

    const result = this.sim.getResult()
    if (result && !this.resultReported) {
      this.resultReported = true
      this.running = false
      this.paused = false
      this.loop.stop()
      this.input.detach()
      this.audio.setMusic(false)
      this.options.callbacks.onResult({ ...result })
    }
  }

  private canResume(): boolean {
    return this.options.canResume ? this.options.canResume() : true
  }

  private handleRender(alpha: number): void {
    if (this.destroyed || !this.prepared) return
    if (this.paused && this.input.pollPausedResume() && this.canResume()) this.resume()
    this.renderer.render(alpha)
  }
}

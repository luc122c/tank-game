import { SIM_DT } from './config'

export type GameLoopOptions = {
  onTick: (tick: number) => void
  onRender: (alpha: number) => void
  now?: () => number
  raf?: (callback: (time: number) => void) => number
  cancelRaf?: (id: number) => void
  maxFrameSeconds?: number
}

export class GameLoop {
  private readonly onTick: (tick: number) => void
  private readonly onRender: (alpha: number) => void
  private readonly now: () => number
  private readonly requestFrame: (callback: (time: number) => void) => number
  private readonly cancelFrame: (id: number) => void
  private readonly maxFrameSeconds: number
  private running = false
  private paused = false
  private rafId: number | null = null
  private lastTime: number | null = null
  private accumulator = 0
  private ticksEmitted = 0

  constructor(options: GameLoopOptions) {
    this.onTick = options.onTick
    this.onRender = options.onRender
    this.now = options.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()))
    this.requestFrame = options.raf ?? ((callback) => {
      if (typeof requestAnimationFrame === 'function') return requestAnimationFrame(callback)
      return 0
    })
    this.cancelFrame = options.cancelRaf ?? ((id) => {
      if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(id)
    })
    this.maxFrameSeconds = options.maxFrameSeconds ?? 0.25
  }

  start(): void {
    if (this.running) return
    this.running = true
    this.paused = false
    this.accumulator = 0
    this.ticksEmitted = 0
    this.lastTime = this.now()
    this.schedule()
  }

  stop(): void {
    if (!this.running) return
    this.running = false
    this.paused = false
    this.accumulator = 0
    this.lastTime = null
    if (this.rafId !== null) {
      this.cancelFrame(this.rafId)
      this.rafId = null
    }
  }

  setPaused(paused: boolean): void {
    if (this.paused === paused) return
    this.paused = paused
    if (paused) {
      this.accumulator = 0
    } else {
      this.accumulator = 0
      this.lastTime = this.now()
    }
  }

  isPaused(): boolean {
    return this.paused
  }

  isRunning(): boolean {
    return this.running
  }

  private schedule(): void {
    if (!this.running || this.rafId !== null) return
    this.rafId = this.requestFrame((time) => this.frame(time))
  }

  private frame(time: number): void {
    this.rafId = null
    if (!this.running) return
    if (this.lastTime === null) this.lastTime = time
    let delta = (time - this.lastTime) / 1000
    this.lastTime = time
    if (!Number.isFinite(delta) || delta < 0) delta = 0

    if (!this.paused) {
      delta = Math.min(delta, this.maxFrameSeconds)
      this.accumulator += delta
      while (this.accumulator + 1e-9 >= SIM_DT) {
        this.accumulator = Math.max(0, this.accumulator - SIM_DT)
        this.ticksEmitted += 1
        this.onTick(this.ticksEmitted)
        if (!this.running) return
      }
      const alpha = Math.min(0.999999, Math.max(0, this.accumulator / SIM_DT))
      this.onRender(alpha)
    } else {
      const alpha = Math.min(0.999999, Math.max(0, this.accumulator / SIM_DT))
      this.onRender(alpha)
    }

    if (this.running) this.schedule()
  }
}

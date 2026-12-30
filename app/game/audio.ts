import type { SimEvent } from './types'

export const AUDIO_SFX_NAMES = ['ui-click', 'lock-on', 'phase-start', 'phase-clear'] as const
export type AudioSfxName = (typeof AUDIO_SFX_NAMES)[number]
export type AudioPlayable = SimEvent | AudioSfxName

export interface AudioParamLike {
  value: number
  setValueAtTime?: (value: number, time: number) => void
  exponentialRampToValueAtTime?: (value: number, time: number) => void
  linearRampToValueAtTime?: (value: number, time: number) => void
}

export interface AudioNodeLike {
  connect: (destination: unknown) => unknown
  disconnect?: () => void
}

export interface OscillatorNodeLike extends AudioNodeLike {
  type?: string
  frequency: AudioParamLike
  start: (time?: number) => void
  stop: (time?: number) => void
}

export interface GainNodeLike extends AudioNodeLike {
  gain: AudioParamLike
}

export interface AudioBufferLike {
  getChannelData?: (channel: number) => Float32Array
}

export interface AudioBufferSourceNodeLike extends AudioNodeLike {
  buffer?: AudioBufferLike | null
  start?: (time?: number) => void
  stop?: (time?: number) => void
}

export interface AudioContextLike {
  currentTime?: number
  state?: string
  sampleRate?: number
  destination: unknown
  resume?: () => Promise<void> | void
  close?: () => Promise<void> | void
  createOscillator?: () => OscillatorNodeLike
  createGain?: () => GainNodeLike
  createBuffer?: (channels: number, length: number, sampleRate: number) => AudioBufferLike
  createBufferSource?: () => AudioBufferSourceNodeLike
}

function defaultContextFactory(): AudioContextLike | null {
  if (typeof window === 'undefined') return null
  const candidate = window as unknown as {
    AudioContext?: new () => AudioContextLike
    webkitAudioContext?: new () => AudioContextLike
  }
  const Ctor = candidate.AudioContext ?? candidate.webkitAudioContext
  if (!Ctor) return null
  try {
    return new Ctor()
  } catch {
    return null
  }
}

function clampVolume(value: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(1, Math.max(0, value))
}

export class AudioManager {
  private readonly ctxFactory: () => AudioContextLike | null
  private ctx: AudioContextLike | null = null
  private sfxGain: GainNodeLike | null = null
  private musicGain: GainNodeLike | null = null
  private sfxVolume = 0.7
  private musicVolume = 0.5
  private unlocked = false
  private disposed = false
  private musicActive = false
  private musicTimer: ReturnType<typeof setInterval> | null = null
  private musicIndex = 0

  constructor(ctxFactory: () => AudioContextLike | null = defaultContextFactory) {
    this.ctxFactory = ctxFactory
  }

  async unlock(): Promise<void> {
    if (this.disposed || this.unlocked) return
    this.unlocked = true
    if (!this.ctx) {
      try {
        this.ctx = this.ctxFactory()
      } catch {
        this.ctx = null
      }
    }
    if (!this.ctx) return
    try {
      if (typeof this.ctx.resume === 'function') await this.ctx.resume()
    } catch {
      // Audio unlock failures must never break the game.
    }
    this.ensureMasterGains()
    this.applyVolumes()
    if (this.musicActive) this.startMusic()
  }

  private ensureMasterGains(): void {
    if (!this.ctx || (this.sfxGain && this.musicGain)) return
    try {
      if (typeof this.ctx.createGain !== 'function') return
      if (!this.sfxGain) {
        const sfx = this.ctx.createGain()
        sfx.connect(this.ctx.destination)
        sfx.gain.value = this.sfxVolume
        this.sfxGain = sfx
      }
      if (!this.musicGain) {
        const music = this.ctx.createGain()
        music.connect(this.ctx.destination)
        music.gain.value = this.musicVolume
        this.musicGain = music
      }
    } catch {
      this.sfxGain = null
      this.musicGain = null
    }
  }

  private applyVolumes(): void {
    if (this.sfxGain) this.sfxGain.gain.value = this.sfxVolume
    if (this.musicGain) this.musicGain.gain.value = this.musicVolume
  }

  setVolumes(sfx: number, music: number): void {
    if (this.disposed) return
    this.sfxVolume = clampVolume(sfx, this.sfxVolume)
    this.musicVolume = clampVolume(music, this.musicVolume)
    this.applyVolumes()
  }

  setMusic(active: boolean): void {
    if (this.disposed) return
    this.musicActive = active
    if (active) this.startMusic()
    else this.stopMusic()
  }

  private startMusic(): void {
    if (this.disposed || !this.ctx || !this.unlocked || !this.musicActive || this.musicTimer !== null) return
    const notes = [220, 277.18, 329.63, 440, 329.63, 277.18]
    const playNote = () => {
      if (this.disposed || !this.musicActive) return
      const note = notes[this.musicIndex % notes.length]!
      this.musicIndex += 1
      this.tone(note, 0.26, 'triangle', 0.04, undefined, 0, this.musicGain)
    }
    playNote()
    this.musicTimer = setInterval(playNote, 380)
  }

  private stopMusic(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer)
      this.musicTimer = null
    }
  }

  private tone(
    frequency: number,
    duration: number,
    type: string,
    volume: number,
    slideTo?: number,
    delay = 0,
    output?: GainNodeLike | null,
  ): void {
    if (this.disposed || !this.ctx) return
    const ctx = this.ctx
    if (typeof ctx.createOscillator !== 'function' || typeof ctx.createGain !== 'function') return
    try {
      const oscillator = ctx.createOscillator()
      const gain = ctx.createGain()
      const now = (ctx.currentTime ?? 0) + delay
      oscillator.type = type
      if (oscillator.frequency) {
        if (typeof oscillator.frequency.setValueAtTime === 'function') oscillator.frequency.setValueAtTime(frequency, now)
        else oscillator.frequency.value = frequency
        if (slideTo !== undefined && typeof oscillator.frequency.exponentialRampToValueAtTime === 'function') {
          oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), now + duration)
        }
      }
      if (gain.gain) {
        gain.gain.value = volume
        if (typeof gain.gain.setValueAtTime === 'function') gain.gain.setValueAtTime(volume, now)
        if (typeof gain.gain.exponentialRampToValueAtTime === 'function') {
          gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.01, duration))
        }
      }
      oscillator.connect(gain)
      gain.connect(output ?? this.sfxGain ?? ctx.destination)
      oscillator.start(now)
      oscillator.stop(now + duration + 0.02)
    } catch {
      // Individual voice failures are non-fatal.
    }
  }

  private noise(duration: number, volume: number, delay = 0): void {
    if (this.disposed || !this.ctx) return
    const ctx = this.ctx
    if (typeof ctx.createBuffer !== 'function' || typeof ctx.createBufferSource !== 'function' || typeof ctx.createGain !== 'function') return
    try {
      const sampleRate = ctx.sampleRate ?? 44100
      const length = Math.max(1, Math.floor(sampleRate * duration))
      const buffer = ctx.createBuffer(1, length, sampleRate)
      const data = typeof buffer.getChannelData === 'function' ? buffer.getChannelData(0) : new Float32Array(length)
      for (let index = 0; index < length; index += 1) {
        data[index] = (Math.random() * 2 - 1) * (1 - index / length)
      }
      const source = ctx.createBufferSource()
      source.buffer = buffer
      const gain = ctx.createGain()
      const now = (ctx.currentTime ?? 0) + delay
      gain.gain.value = volume
      if (typeof gain.gain.setValueAtTime === 'function') gain.gain.setValueAtTime(volume, now)
      if (typeof gain.gain.exponentialRampToValueAtTime === 'function') {
        gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.01, duration))
      }
      source.connect(gain)
      gain.connect(this.sfxGain ?? ctx.destination)
      source.start?.(now)
      source.stop?.(now + duration + 0.02)
    } catch {
      // Non-fatal.
    }
  }

  private chime(base: number, volume = 0.09): void {
    this.tone(base, 0.11, 'triangle', volume)
    this.tone(base * 1.5, 0.16, 'triangle', volume, undefined, 0.08)
  }

  play(event: AudioPlayable): void {
    if (this.disposed || !this.ctx) return
    if (typeof event === 'string') {
      switch (event) {
        case 'ui-click':
          this.tone(620, 0.05, 'square', 0.07)
          break
        case 'lock-on':
          this.tone(960, 0.08, 'sine', 0.1, 1280)
          break
        case 'phase-start':
          this.tone(330, 0.24, 'sawtooth', 0.1)
          this.tone(440, 0.28, 'sawtooth', 0.1, undefined, 0.14)
          break
        case 'phase-clear':
          this.chime(523.25)
          this.tone(783.99, 0.2, 'triangle', 0.09, undefined, 0.18)
          break
      }
      return
    }

    switch (event.type) {
      case 'shot-fired':
        if (event.weapon === 'cannon') {
          this.noise(0.08, 0.15)
          this.tone(120, 0.12, 'square', 0.13, 60)
        } else if (event.weapon === 'rotary') {
          this.tone(760, 0.04, 'square', 0.07, 420)
        } else if (event.weapon === 'siege-rocket') {
          this.noise(0.24, 0.2)
          this.tone(180, 0.32, 'sawtooth', 0.15, 70)
        } else {
          this.tone(300, 0.08, 'sawtooth', 0.055, 220)
        }
        break
      case 'explosion':
        this.noise(0.34, 0.24)
        this.tone(70, 0.38, 'sine', 0.18, 35)
        break
      case 'enemy-killed':
        this.tone(240, 0.12, 'triangle', 0.11, 120)
        break
      case 'pickup-spawned':
        this.tone(880, 0.1, 'sine', 0.075, 1100)
        break
      case 'pickup-collected':
        this.chime(660)
        break
      case 'tank-damaged':
        this.tone(140, 0.12, 'square', 0.11, 90)
        break
      case 'tank-destroyed':
        this.noise(0.42, 0.26)
        this.tone(80, 0.42, 'sawtooth', 0.18, 40)
        break
      case 'tank-respawned':
        this.tone(440, 0.12, 'sine', 0.08)
        this.tone(660, 0.15, 'sine', 0.08, undefined, 0.1)
        break
      case 'boss-staggered':
        this.tone(160, 0.24, 'triangle', 0.14, 110)
        break
      case 'prop-destroyed':
        this.noise(0.12, 0.11)
        this.tone(150, 0.1, 'square', 0.08)
        break
      case 'building-collapsed':
        this.noise(0.65, 0.28)
        this.tone(55, 0.65, 'sine', 0.2, 30)
        break
      case 'phase-intro':
        this.tone(196, 0.18, 'sine', 0.06)
        break
      case 'phase-started':
        this.tone(330, 0.22, 'sawtooth', 0.09)
        break
      case 'phase-cleared':
      case 'run-ended': {
        if (event.type === 'run-ended' && event.result.outcome === 'run-over') {
          this.tone(330, 0.22, 'triangle', 0.11, 220)
          this.tone(247, 0.3, 'triangle', 0.11, 165, 0.18)
        } else {
          this.chime(523.25)
          this.tone(783.99, 0.22, 'triangle', 0.09, undefined, 0.18)
          this.tone(1046.5, 0.3, 'triangle', 0.08, undefined, 0.32)
        }
        break
      }
      case 'lock-changed':
        if (event.targetId !== null) this.tone(960, 0.07, 'sine', 0.08, 1280)
        break
      default:
        break
    }
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.musicActive = false
    this.stopMusic()
    try {
      void this.ctx?.close?.()
    } catch {
      // ignore
    }
    this.ctx = null
    this.sfxGain = null
    this.musicGain = null
  }
}

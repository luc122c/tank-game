import { expect, it, vi } from 'vitest'
import { Game, randomSimSeed } from '~/game/engine'
import type { RuntimeAdapters, RuntimeAudio, RuntimeRenderer } from '~/game/engine'
import type { HudSnapshot, LevelDefinition, QualityLevel, RunSummary, SimEvent, SimSnapshot } from '~/game/types'
import type { GamepadLike } from '~/game/input'

class FakeRaf {
  time = 0
  private nextId = 1
  private queue = new Map<number, (time: number) => void>()
  now = () => this.time
  raf = (callback: (time: number) => void) => {
    const id = this.nextId
    this.nextId += 1
    this.queue.set(id, callback)
    return id
  }

  cancelRaf = (id: number) => {
    this.queue.delete(id)
  }

  get pending(): number {
    return this.queue.size
  }

  frame(deltaMs: number): void {
    this.time += deltaMs
    const entries = [...this.queue.entries()]
    this.queue.clear()
    for (const [, callback] of entries) callback(this.time)
  }
}

class FakeRenderer implements RuntimeRenderer {
  initLevel: LevelDefinition | null = null
  progress: number[] = []
  failWith: string | null = null
  snapshots: SimSnapshot[] = []
  eventTypes: string[] = []
  totalEvents = 0
  renderAlphas: number[] = []
  qualities: QualityLevel[] = []
  reducedMotionCalls: boolean[] = []
  resizes: [number, number, number][] = []
  resetCalls = 0
  disposed = false

  async init(level: LevelDefinition, onProgress?: (fraction: number) => void): Promise<void> {
    this.initLevel = level
    onProgress?.(0.4)
    if (this.failWith) throw new Error(this.failWith)
    onProgress?.(1)
  }

  sync(snapshot: SimSnapshot, events: SimEvent[]): void {
    this.snapshots.push(snapshot)
    this.totalEvents += events.length
    for (const event of events) this.eventTypes.push(event.type)
  }

  render(alpha: number): void {
    this.renderAlphas.push(alpha)
  }

  reset(): void {
    this.resetCalls += 1
  }

  resize(width: number, height: number, dpr: number): void {
    this.resizes.push([width, height, dpr])
  }

  setQuality(quality: QualityLevel): void {
    this.qualities.push(quality)
  }

  setReducedMotion(reducedMotion: boolean): void {
    this.reducedMotionCalls.push(reducedMotion)
  }

  dispose(): void {
    this.disposed = true
  }
}

class FakeAudio implements RuntimeAudio {
  unlockCalls = 0
  played: SimEvent[] = []
  volumes: [number, number][] = []
  music: boolean[] = []
  disposed = false

  async unlock(): Promise<void> {
    this.unlockCalls += 1
  }

  play(event: SimEvent): void {
    this.played.push(event)
  }

  setVolumes(sfx: number, music: number): void {
    this.volumes.push([sfx, music])
  }

  setMusic(active: boolean): void {
    this.music.push(active)
  }

  dispose(): void {
    this.disposed = true
  }
}

class FakeInputTarget {
  private readonly listeners = new Map<string, Set<(event: Record<string, unknown>) => void>>()

  addEventListener(type: string, listener: (event: Record<string, unknown>) => void): void {
    const set = this.listeners.get(type) ?? new Set()
    set.add(listener)
    this.listeners.set(type, set)
  }

  removeEventListener(type: string, listener: (event: Record<string, unknown>) => void): void {
    this.listeners.get(type)?.delete(listener)
  }

  dispatch(type: string, event: Record<string, unknown>): void {
    for (const listener of [...(this.listeners.get(type) ?? [])]) listener(event)
  }
}

function makeGame(options: {
  failWith?: string
  inputTarget?: EventTarget | null
  quality?: QualityLevel
  seedSource?: () => number
  gamepadProvider?: () => (Gamepad | null)[]
  canResume?: () => boolean
} = {}) {
  const raf = new FakeRaf()
  const renderer = new FakeRenderer()
  if (options.failWith) renderer.failWith = options.failWith
  const audio = new FakeAudio()
  const adapters: RuntimeAdapters = {
    createRenderer: () => renderer,
    createAudio: () => audio,
  }
  const loading: (number | null)[] = []
  const huds: HudSnapshot[] = []
  const results: RunSummary[] = []
  const pauses: boolean[] = []
  const game = new Game({
    canvas: {} as HTMLCanvasElement,
    quality: options.quality ?? 'high',
    seedSource: options.seedSource,
    reducedMotion: false,
    sfxVolume: 0.7,
    musicVolume: 0.5,
    adapters,
    callbacks: {
      onHud: (hud) => huds.push(hud),
      onResult: (result) => results.push(result),
      onPause: (paused) => pauses.push(paused),
      onLoading: (progress) => loading.push(progress),
    },
    now: raf.now,
    raf: raf.raf,
    cancelRaf: raf.cancelRaf,
    inputTarget: options.inputTarget ?? null,
    gamepadProvider: options.gamepadProvider,
    canResume: options.canResume,
  })
  return { game, raf, renderer, audio, adapters, loading, huds, results, pauses }
}

it('uses a fresh injected seed per run and passes configured quality into the sim', async () => {
  const seeds = [0x12345678, 0x87654321]
  let next = 0
  const { game, raf, renderer } = makeGame({
    quality: 'low',
    seedSource: () => seeds[next++]!,
  })
  await game.prepare()
  game.start()
  raf.frame(20)
  expect(renderer.snapshots.at(-1)).toMatchObject({ seed: seeds[0], quality: 'low' })
  game.setQuality('high')
  game.restart()
  raf.frame(20)
  expect(renderer.snapshots.at(-1)).toMatchObject({ seed: seeds[1], quality: 'high' })
  game.destroy()
})

it('randomSimSeed uses crypto.getRandomValues and falls back to a uint32', () => {
  vi.stubGlobal('crypto', { getRandomValues: (values: Uint32Array) => { values[0] = 0xdeadbeef; return values } })
  expect(randomSimSeed()).toBe(0xdeadbeef)
  vi.stubGlobal('crypto', undefined)
  const fallback = randomSimSeed()
  expect(Number.isInteger(fallback)).toBe(true)
  expect(fallback).toBeGreaterThanOrEqual(0)
  expect(fallback).toBeLessThanOrEqual(0xffffffff)
  vi.unstubAllGlobals()
})

it('prepare forwards renderer progress to onLoading and resolves', async () => {
  const { game, renderer, loading, raf } = makeGame()
  await expect(game.prepare()).resolves.toBeUndefined()
  expect(renderer.initLevel?.id).toBe('city')
  expect(loading).toEqual([null, 0.4, 1])
  expect(raf.pending).toBe(0)
  expect(renderer.snapshots).toEqual([])
  game.destroy()
})

it('prepare rejects with a friendly error when renderer init fails and does not start the loop', async () => {
  const { game, renderer, loading, raf, results } = makeGame({ failWith: 'Simulated GPU failure' })
  const error = await game.prepare().catch((reason: unknown) => reason)
  expect(error).toBeInstanceOf(Error)
  expect((error as Error).message).toMatch(/Could not load the game/i)
  expect((error as Error).cause).toBeInstanceOf(Error)
  expect(((error as Error).cause as Error).message).toBe('Simulated GPU failure')
  expect(loading).toEqual([null, 0.4])
  expect(raf.pending).toBe(0)
  expect(renderer.snapshots).toEqual([])
  expect(results).toEqual([])
  game.start()
  raf.frame(50)
  expect(renderer.snapshots).toEqual([])
  game.destroy()
})

it('steps the sim with a four-tank squad, forwards events to renderer/audio and throttles HUD updates', async () => {
  const { game, raf, renderer, audio, loading, huds } = makeGame()
  await game.prepare()
  game.start()
  expect(audio.unlockCalls).toBe(1)
  expect(audio.music).toEqual([true])
  expect(raf.pending).toBe(1)

  for (let index = 0; index < 3; index += 1) raf.frame(50)
  expect(renderer.snapshots).toHaveLength(9)
  const last = renderer.snapshots.at(-1)!
  expect(last.tanks.map((tank) => tank.participantId)).toEqual(['p0', 'p1', 'p2', 'p3'])
  expect(last.phase?.stage).toBe('intro')
  expect(renderer.eventTypes).toContain('phase-intro')
  expect(renderer.renderAlphas).toHaveLength(3)
  expect(audio.played).toHaveLength(renderer.totalEvents)
  // Tick 1 emits phase-intro (immediate HUD); tick 7 is the next 6-tick HUD update.
  expect(huds).toHaveLength(2)
  expect(huds[0]?.allies.map((ally) => ally.name)).toEqual(['Alpha', 'Bravo', 'Charlie'])
  expect(loading).toEqual([null, 0.4, 1])

  for (let index = 0; index < 22; index += 1) raf.frame(50)
  const playing = renderer.snapshots.at(-1)!
  expect(playing.phase?.stage).toBe('playing')
  expect(renderer.eventTypes).toContain('phase-started')
  expect(audio.played.length).toBe(renderer.totalEvents)
  expect(audio.played.some((event) => event.type === 'phase-intro')).toBe(true)

  // Pause stops ticks, clears music/inputs and notifies; resume unlocks and continues.
  game.setTouch('fire', true)
  game.pause()
  expect(audio.music.at(-1)).toBe(false)
  const tickCountAtPause = renderer.snapshots.length
  const playedAtPause = audio.played.length
  raf.frame(50)
  raf.frame(50)
  expect(renderer.snapshots).toHaveLength(tickCountAtPause)
  expect(audio.played).toHaveLength(playedAtPause)

  game.resume()
  expect(audio.unlockCalls).toBe(2)
  expect(audio.music.at(-1)).toBe(true)
  raf.frame(50)
  expect(renderer.snapshots.length).toBeGreaterThan(tickCountAtPause)
  expect(game).toBeTruthy()
  game.destroy()
})

it('resumes from pause with Escape/P and gamepad Start', async () => {
  const target = new FakeInputTarget()
  let pads: (GamepadLike | null)[] = [null]
  const { game, raf, pauses } = makeGame({
    inputTarget: target as unknown as EventTarget,
    gamepadProvider: () => pads as unknown as (Gamepad | null)[],
  })
  await game.prepare()
  game.start()
  game.pause()
  expect(pauses).toEqual([true])

  let prevented = false
  target.dispatch('keydown', {
    key: 'Escape',
    code: 'Escape',
    repeat: false,
    preventDefault() {
      prevented = true
    },
  })
  expect(prevented).toBe(true)
  expect(pauses).toEqual([true, false])
  expect(raf.pending).toBe(1)

  game.pause()
  expect(pauses).toEqual([true, false, true])
  const pad = {
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    connected: true,
  } satisfies GamepadLike
  pad.buttons[9] = { pressed: true, value: 1 }
  pads = [pad]
  raf.frame(16)
  expect(pauses).toEqual([true, false, true, false])
  game.destroy()
})

it('does not resume while Start is still held after gamepad pause', async () => {
  const target = new FakeInputTarget()
  let pads: (GamepadLike | null)[] = [null]
  const { game, raf, pauses } = makeGame({
    inputTarget: target as unknown as EventTarget,
    gamepadProvider: () => pads as unknown as (Gamepad | null)[],
  })
  await game.prepare()
  game.start()
  const pad = {
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    connected: true,
  } satisfies GamepadLike
  pad.buttons[9] = { pressed: true, value: 1 }
  pads = [pad]
  raf.frame(20)
  expect(pauses).toEqual([true])
  for (let frame = 0; frame < 5; frame += 1) raf.frame(16)
  expect(pauses).toEqual([true])
  pad.buttons[9] = { pressed: false, value: 0 }
  raf.frame(16)
  pad.buttons[9] = { pressed: true, value: 1 }
  raf.frame(16)
  expect(pauses).toEqual([true, false])
  game.destroy()
})

it('does not resume while the canResume veto is false', async () => {
  const target = new FakeInputTarget()
  let allowed = false
  const { game, pauses } = makeGame({
    inputTarget: target as unknown as EventTarget,
    canResume: () => allowed,
  })
  await game.prepare()
  game.start()
  game.pause()
  expect(pauses).toEqual([true])
  target.dispatch('keydown', { key: 'Escape', code: 'Escape', repeat: false, preventDefault() {} })
  expect(pauses).toEqual([true])
  allowed = true
  target.dispatch('keydown', { key: 'Escape', code: 'Escape', repeat: false, preventDefault() {} })
  expect(pauses).toEqual([true, false])
  game.destroy()
})

it('does not consume gameplay key defaults while paused or on results and reattaches on resume/restart', async () => {
  const target = new FakeInputTarget()
  const { game, raf, results } = makeGame({ inputTarget: target as unknown as EventTarget })
  const fireKey = () => ({
    key: ' ',
    code: 'Space',
    repeat: false,
    prevented: false,
    preventDefault(this: { prevented: boolean }) {
      this.prevented = true
    },
  })
  await game.prepare()
  game.start()
  const playingKey = fireKey()
  target.dispatch('keydown', playingKey)
  expect(playingKey.prevented).toBe(true)
  target.dispatch('keyup', { key: ' ', code: 'Space' })

  game.pause()
  const pausedKey = fireKey()
  target.dispatch('keydown', pausedKey)
  expect(pausedKey.prevented).toBe(false)
  game.resume()
  const resumedKey = fireKey()
  target.dispatch('keydown', resumedKey)
  expect(resumedKey.prevented).toBe(true)
  target.dispatch('keyup', { key: ' ', code: 'Space' })

  for (let frame = 0; frame < 1400 && results.length === 0; frame += 1) raf.frame(250)
  expect(results).toHaveLength(1)
  const resultsKey = fireKey()
  target.dispatch('keydown', resultsKey)
  expect(resultsKey.prevented).toBe(false)
  game.restart()
  const restartedKey = fireKey()
  target.dispatch('keydown', restartedKey)
  expect(restartedKey.prevented).toBe(true)
  game.destroy()
})

it('forwards validated viewport resizes to the renderer until destroyed', async () => {
  const { game, renderer } = makeGame()
  await game.prepare()
  game.resize(844, 390, 2)
  expect(renderer.resizes.at(-1)).toEqual([844, 390, 2])
  game.resize(0, 390, 2)
  game.resize(Number.NaN, 390, 2)
  expect(renderer.resizes.at(-1)).toEqual([844, 390, 2])
  game.resize(390, 844, 3)
  expect(renderer.resizes.at(-1)).toEqual([390, 844, 3])

  game.destroy()
  game.resize(100, 100, 1)
  expect(renderer.resizes.at(-1)).toEqual([390, 844, 3])
})

it('reports results once, stops the loop, restarts into a fresh squad run and supports runtime setters', async () => {
  const { game, raf, renderer, audio, huds, results, pauses } = makeGame()
  await game.prepare()
  game.start()

  for (let frame = 0; frame < 1400 && results.length === 0; frame += 1) raf.frame(250)
  expect(results).toHaveLength(1)
  expect(['win', 'run-over']).toContain(results[0]!.outcome)
  expect(Number.isFinite(results[0]!.score)).toBe(true)
  expect(renderer.snapshots.at(-1)?.ended).toBe(true)
  expect(huds.at(-1)?.stage).toBe('results')
  expect(raf.pending).toBe(0)
  expect(audio.music.at(-1)).toBe(false)
  const syncCountAtResult = renderer.snapshots.length
  raf.frame(250)
  expect(renderer.snapshots).toHaveLength(syncCountAtResult)

  game.setQuality('low')
  expect(renderer.qualities.at(-1)).toBe('low')
  game.setVolumes(0.2, 0.3)
  expect(audio.volumes.at(-1)).toEqual([0.2, 0.3])
  game.setReducedMotion(true)
  expect(renderer.reducedMotionCalls.at(-1)).toBe(true)

  game.restart()
  expect(renderer.resetCalls).toBe(1)
  expect(raf.pending).toBe(1)
  expect(audio.music.at(-1)).toBe(true)
  raf.frame(50)
  const fresh = renderer.snapshots.at(-1)!
  expect(fresh.phase).toMatchObject({ id: 'swarm', stage: 'intro' })
  expect(fresh.tanks).toHaveLength(4)
  expect(fresh.score).toBe(0)
  expect(pauses).toEqual([])

  game.destroy()
  expect(renderer.disposed).toBe(true)
  expect(audio.disposed).toBe(true)
  expect(raf.pending).toBe(0)
})

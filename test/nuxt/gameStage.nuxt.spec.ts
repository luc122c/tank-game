import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import GameStage from '~/components/game/GameStage.client.vue'
import type { HudSnapshot, RunSummary } from '~/game/types'

const mocks = vi.hoisted(() => {
  const instances: any[] = []
  const state = {
    holdPrepare: false,
    holdImport: false,
    prepareReject: false,
    releasePrepare: null as null | (() => void),
    releaseImport: null as null | (() => void),
  }
  class FakeGame {
    options: any
    prepareCalls = 0
    startCalls = 0
    pauseCalls = 0
    resumeCalls = 0
    restartCalls = 0
    destroyCalls = 0
    qualityCalls: string[] = []
    volumeCalls: [number, number][] = []
    reducedMotionCalls: boolean[] = []
    touchCalls: [string, boolean][] = []
    resizeCalls: [number, number, number][] = []

    constructor(options: any) {
      this.options = options
      instances.push(this)
    }

    async prepare() {
      this.prepareCalls += 1
      if (state.holdPrepare) {
        await new Promise<void>((resolve) => {
          state.releasePrepare = resolve
        })
      }
      if (state.prepareReject) throw new Error('Simulated renderer failure')
    }

    start() {
      this.startCalls += 1
    }

    pause() {
      this.pauseCalls += 1
      this.options.callbacks.onPause(true)
    }

    resume() {
      this.resumeCalls += 1
      this.options.callbacks.onPause(false)
    }

    restart() {
      this.restartCalls += 1
    }

    setQuality(quality: string) {
      this.qualityCalls.push(quality)
    }

    setVolumes(sfx: number, music: number) {
      this.volumeCalls.push([sfx, music])
    }

    setReducedMotion(value: boolean) {
      this.reducedMotionCalls.push(value)
    }

    setTouch(action: string, pressed: boolean) {
      this.touchCalls.push([action, pressed])
    }

    resize(width: number, height: number, dpr: number) {
      this.resizeCalls.push([width, height, dpr])
    }

    destroy() {
      this.destroyCalls += 1
    }

    emitHud(hud: HudSnapshot) {
      this.options.callbacks.onHud(hud)
    }

    emitResult(result: RunSummary) {
      this.options.callbacks.onResult(result)
    }

    emitLoading(progress: number | null) {
      this.options.callbacks.onLoading(progress)
    }
  }
  return { instances, state, FakeGame }
})

const telemetry = vi.hoisted(() => ({
  trackCalls: [] as [string, unknown][],
  reportCalls: [] as [unknown, unknown][],
}))

vi.mock('~/game/engine', async () => {
  if (mocks.state.holdImport) {
    await new Promise<void>((resolve) => {
      mocks.state.releaseImport = resolve
    })
  }
  return { Game: mocks.FakeGame }
})
vi.mock('~/game/render/renderer', () => ({ GameRenderer: class { constructor() {} } }))
vi.mock('~/game/audio', () => ({ AudioManager: class {} }))
vi.mock('~/utils/analytics', () => ({
  useAnalytics: () => ({
    track: (event: string, props?: unknown) => {
      telemetry.trackCalls.push([event, props])
    },
  }),
}))
vi.mock('~/utils/errorTracking', () => ({
  reportError: (error: unknown, context: unknown) => {
    telemetry.reportCalls.push([error, context])
  },
}))

type Listener = (event: { matches: boolean; media: string }) => void

class FakeMediaQuery {
  listeners = new Set<Listener>()

  constructor(public media: string, public matches: boolean) {}

  addEventListener(type: string, listener: Listener) {
    if (type === 'change') this.listeners.add(listener)
  }

  removeEventListener(type: string, listener: Listener) {
    if (type === 'change') this.listeners.delete(listener)
  }

  addListener(listener: Listener) {
    this.listeners.add(listener)
  }

  removeListener(listener: Listener) {
    this.listeners.delete(listener)
  }

  setMatches(matches: boolean) {
    this.matches = matches
    for (const listener of [...this.listeners]) listener({ matches, media: this.media })
  }
}

let portrait: FakeMediaQuery
let coarse: FakeMediaQuery
let wrapper: Awaited<ReturnType<typeof mountSuspended>> | null = null

function installMatchMedia(options: { portrait?: boolean; coarse?: boolean } = {}) {
  portrait = new FakeMediaQuery('(orientation: portrait)', options.portrait ?? false)
  coarse = new FakeMediaQuery('(pointer: coarse)', options.coarse ?? false)
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => {
      if (query.includes('orientation: portrait')) return portrait as unknown as MediaQueryList
      if (query.includes('pointer: coarse')) return coarse as unknown as MediaQueryList
      return new FakeMediaQuery(query, false) as unknown as MediaQueryList
    },
  })
}

async function settle(): Promise<void> {
  for (let index = 0; index < 4; index += 1) {
    await flushPromises()
    await nextTick()
  }
}

async function mountStage() {
  wrapper = await mountSuspended(GameStage)
  for (let index = 0; index < 20 && mocks.instances.length === 0; index += 1) {
    await flushPromises()
  }
  return wrapper
}

function makeHud(overrides: Partial<HudSnapshot> = {}): HudSnapshot {
  return {
    score: 120,
    phaseIndex: 0,
    phaseCount: 3,
    phaseKind: 'swarm',
    phaseLabel: 'Swarm',
    stage: 'playing',
    timerTicks: 60 * 90,
    quotaRemaining: 100,
    bossHp: null,
    bossMaxHp: null,
    tankHp: 100,
    tankMaxHp: 100,
    alive: true,
    weapon: 'cannon',
    ammo: null,
    lockTargetId: null,
    allies: [
      { participantId: 'p1', name: 'Alpha', hp: 100, maxHp: 100, alive: true, respawnTicks: 0 },
      { participantId: 'p2', name: 'Bravo', hp: 100, maxHp: 100, alive: true, respawnTicks: 0 },
      { participantId: 'p3', name: 'Charlie', hp: 100, maxHp: 100, alive: true, respawnTicks: 0 },
    ],
    ...overrides,
  }
}

beforeEach(() => {
  mocks.instances.length = 0
  mocks.state.holdPrepare = false
  mocks.state.holdImport = false
  mocks.state.prepareReject = false
  mocks.state.releasePrepare = null
  mocks.state.releaseImport = null
  telemetry.trackCalls.length = 0
  telemetry.reportCalls.length = 0
  localStorage.clear()
  installMatchMedia()
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

function dispatchBeforeUnload(): BeforeUnloadEvent {
  const event = new Event('beforeunload', { cancelable: true }) as BeforeUnloadEvent
  window.dispatchEvent(event)
  return event
}

it('prompts before unloading the page while a run is active, but not on the start screen', async () => {
  const page = await mountStage()
  await settle()
  expect(dispatchBeforeUnload().defaultPrevented).toBe(false)

  await page.findAll('button').find((button: any) => button.text() === 'Play')!.trigger('click')
  await nextTick()
  expect(dispatchBeforeUnload().defaultPrevented).toBe(true)
  window.dispatchEvent(new Event('blur'))
  await nextTick()
  expect(dispatchBeforeUnload().defaultPrevented).toBe(true)

  window.dispatchEvent(new Event('blur'))
  await nextTick()
  expect(dispatchBeforeUnload().defaultPrevented).toBe(true)
})

it('does not prompt when leaving intentionally through the pause Quit button', async () => {
  const confirm = vi.fn(() => false)
  Object.defineProperty(window, 'confirm', { configurable: true, writable: true, value: confirm })
  const page = await mountStage()
  await settle()
  await page.findAll('button').find((button: any) => button.text() === 'Play')!.trigger('click')
  await nextTick()
  window.dispatchEvent(new Event('blur'))
  await nextTick()
  await page.findAll('button').find((button: any) => button.text() === 'Quit')!.trigger('click')
  await settle()
  expect(confirm).not.toHaveBeenCalled()
  delete (window as unknown as { confirm?: unknown }).confirm
})

it('does not create a Game when unmounted while its module is still loading', async () => {
  mocks.state.holdImport = true
  const page = await mountSuspended(GameStage)
  await nextTick()
  page.unmount()
  wrapper = null
  mocks.state.holdImport = false
  mocks.state.releaseImport?.()
  await settle()
  expect(mocks.instances).toHaveLength(0)
  expect(telemetry.reportCalls).toEqual([])
})

it('destroys a constructed Game if unmounted while prepare is still pending', async () => {
  mocks.state.holdPrepare = true
  const page = await mountStage()
  expect(mocks.instances).toHaveLength(1)
  const game = mocks.instances[0]
  page.unmount()
  wrapper = null
  mocks.state.releasePrepare?.()
  await settle()
  expect(game.destroyCalls).toBe(1)
})

it('shows loading progress, transitions start -> playing -> results, saves the run and retries', async () => {
  mocks.state.holdPrepare = true
  const page = await mountStage()
  const game = mocks.instances[0]
  expect(game).toBeTruthy()
  expect(page.text()).toContain('Loading…')
  expect(page.text()).not.toContain('Could not load the game.')

  game.emitLoading(0.42)
  await nextTick()
  expect(page.text()).toContain('Loading 42%')

  mocks.state.holdPrepare = false
  mocks.state.releasePrepare?.()
  await settle()
  expect(page.text()).toContain('Ready,')
  expect(page.text()).toContain('Play')
  expect(page.find('.game-stage > .stage-overlay.overlay .start-overlay').exists()).toBe(true)
  expect(game.prepareCalls).toBe(1)
  expect(game.startCalls).toBe(0)

  await page.findAll('button').find((button: any) => button.text() === 'Play')!.trigger('click')
  await nextTick()
  expect(game.startCalls).toBe(1)
  expect(page.text()).not.toContain('Ready,')
  expect(telemetry.trackCalls).toContainEqual(['run_started', { quality: 'high' }])

  game.emitHud(makeHud({ stage: 'intro', phaseLabel: 'Swarm' }))
  await nextTick()
  expect(page.text()).toContain('Get ready')
  expect(page.text()).toContain('Swarm')
  expect(page.text()).toContain('Destroy 100 robots')

  game.emitHud(makeHud())
  await nextTick()
  expect(page.text()).toContain('Score 120')
  expect(page.text()).toContain('1:30')
  expect(page.text()).toContain('Alpha')
  expect(telemetry.trackCalls).toContainEqual(['phase_reached', { phaseId: 'swarm', phaseIndex: 0, quality: 'high' }])

  // Repeating the same phase in HUD updates does not emit phase_reached again.
  game.emitHud(makeHud({ score: 150 }))
  await nextTick()
  expect(telemetry.trackCalls.filter(([event]) => event === 'phase_reached')).toHaveLength(1)
  game.emitHud(makeHud({ phaseIndex: 1, phaseKind: 'boss', phaseLabel: 'Mini-boss', quotaRemaining: null, timerTicks: 60 * 60, bossHp: 3000, bossMaxHp: 3000 }))
  await nextTick()
  expect(telemetry.trackCalls).toContainEqual(['phase_reached', { phaseId: 'mini-boss', phaseIndex: 1, quality: 'high' }])
  game.emitHud(makeHud({ phaseIndex: 2, phaseKind: 'boss', phaseLabel: 'Boss', quotaRemaining: null, timerTicks: 90 * 60, bossHp: 9000, bossMaxHp: 9000 }))
  await nextTick()
  expect(telemetry.trackCalls).toContainEqual(['phase_reached', { phaseId: 'boss', phaseIndex: 2, quality: 'high' }])

  const summary: RunSummary = {
    outcome: 'win',
    score: 4321,
    phaseId: 'boss',
    phaseIndex: 2,
    kills: 100,
    durationTicks: 60 * 125,
    deaths: 1,
    allyDeaths: 2,
  }
  game.emitResult(summary)
  await settle()
  expect(page.text()).toContain('WIN')
  expect(page.text()).toContain('4321')
  expect(page.find('.game-stage > .stage-overlay.overlay .results-overlay').exists()).toBe(true)
  expect(page.text()).toContain('Wingmen down: 2')
  expect(telemetry.trackCalls).toContainEqual(['run_ended', { outcome: 'win', phaseId: 'boss', quality: 'high' }])
  const stored = JSON.parse(localStorage.getItem('tank-game:v1:scores') ?? 'null')
  expect(stored.results).toHaveLength(1)
  expect(stored.results[0]).toMatchObject({ score: 4321, outcome: 'win', allyDeaths: 2 })

  await page.findAll('button').find((button: any) => button.text() === 'Retry')!.trigger('click')
  await nextTick()
  expect(game.restartCalls).toBe(1)
  expect(page.text()).not.toContain('Wingmen down: 2')
  expect(telemetry.trackCalls.filter(([event]) => event === 'run_started')).toHaveLength(2)
})

it('shows the error overlay on prepare failure and Retry recreates the engine and prepares again', async () => {
  mocks.state.prepareReject = true
  const page = await mountStage()
  await settle()
  expect(mocks.instances).toHaveLength(1)
  const first = mocks.instances[0]
  expect(page.text()).toContain('Could not load the game.')
  expect(page.text()).not.toContain('Reference:')
  expect(telemetry.reportCalls).toHaveLength(1)
  expect(telemetry.reportCalls[0]![1]).toEqual({ area: 'game-load' })
  expect(telemetry.trackCalls.filter(([event]) => event === 'game_load_failed')).toEqual([
    ['game_load_failed', { quality: 'high' }],
  ])
  expect(page.findAll('button').find((button: any) => button.text() === 'Retry')).toBeTruthy()
  expect(first.destroyCalls).toBe(0)

  mocks.state.prepareReject = false
  await page.findAll('button').find((button: any) => button.text() === 'Retry')!.trigger('click')
  await settle()
  expect(mocks.instances).toHaveLength(2)
  expect(first.destroyCalls).toBe(1)
  const second = mocks.instances[1]
  expect(second.prepareCalls).toBe(1)
  expect(page.text()).toContain('Ready,')
  expect(page.text()).not.toContain('Could not load the game.')
})

it('auto-pauses on hidden tabs and window blur without resuming, and applies pause-overlay settings', async () => {
  const page = await mountStage()
  const game = mocks.instances[0]
  await settle()
  await page.findAll('button').find((button: any) => button.text() === 'Play')!.trigger('click')
  await nextTick()

  Object.defineProperty(document, 'hidden', { configurable: true, value: true })
  document.dispatchEvent(new Event('visibilitychange'))
  await nextTick()
  expect(game.pauseCalls).toBe(1)
  expect(page.text()).toContain('Paused')
  expect(page.find('.game-stage > .stage-overlay.overlay .pause-overlay').exists()).toBe(true)

  Object.defineProperty(document, 'hidden', { configurable: true, value: false })
  document.dispatchEvent(new Event('visibilitychange'))
  await nextTick()
  expect(game.resumeCalls).toBe(0)
  expect(page.text()).toContain('Paused')

  await page.findAll('button').find((button: any) => button.text() === 'Low')!.trigger('click')
  await page.findAll('button').find((button: any) => button.text() === 'Reduced motion: Off')!.trigger('click')
  await nextTick()
  expect(game.qualityCalls).toContain('low')
  expect(game.reducedMotionCalls).toContain(true)

  await page.findAll('button').find((button: any) => button.text() === 'Resume')!.trigger('click')
  await nextTick()
  expect(game.resumeCalls).toBe(1)
  expect(page.text()).not.toContain('Paused')

  window.dispatchEvent(new Event('blur'))
  await nextTick()
  expect(game.pauseCalls).toBe(2)
  expect(page.text()).toContain('Paused')
})

it('clears held touch input when paused by window blur', async () => {
  installMatchMedia({ coarse: true })
  const page = await mountStage()
  const game = mocks.instances[0]
  await settle()
  await page.findAll('button').find((button: any) => button.text() === 'Play')!.trigger('click')
  await nextTick()

  const fire = page.get('button[aria-label="Fire"]')
  expect(fire.exists()).toBe(true)
  await fire.trigger('pointerdown')
  expect(game.touchCalls).toContainEqual(['fire', true])

  window.dispatchEvent(new Event('blur'))
  await nextTick()
  expect(game.pauseCalls).toBe(1)
  expect(game.touchCalls).toContainEqual(['fire', false])
  expect(page.text()).toContain('Paused')
})

it('auto-pauses on a coarse-pointer portrait device, shows the rotate prompt, and stays paused after returning to landscape', async () => {
  installMatchMedia({ coarse: true, portrait: false })
  const page = await mountStage()
  const game = mocks.instances[0]
  await settle()
  await page.findAll('button').find((button: any) => button.text() === 'Play')!.trigger('click')
  await nextTick()

  const fire = page.get('button[aria-label="Fire"]')
  await fire.trigger('pointerdown')
  expect(game.touchCalls).toContainEqual(['fire', true])

  portrait.setMatches(true)
  await nextTick()
  expect(game.pauseCalls).toBe(1)
  expect(game.touchCalls).toContainEqual(['fire', false])
  expect(page.text()).toContain('Rotate your device to landscape')
  expect(page.text()).toContain('Paused')
  expect(game.options.canResume?.()).toBe(false)
  game.options.callbacks.onPause(false)
  await nextTick()
  expect(page.text()).toContain('Paused')
  expect(game.resumeCalls).toBe(0)

  portrait.setMatches(false)
  await nextTick()
  expect(page.text()).not.toContain('Rotate your device to landscape')
  expect(page.text()).toContain('Paused')
  expect(game.options.canResume?.()).toBe(true)
  expect(game.resumeCalls).toBe(0)

  await page.findAll('button').find((button: any) => button.text() === 'Resume')!.trigger('click')
  await nextTick()
  expect(game.resumeCalls).toBe(1)
  expect(page.text()).not.toContain('Paused')
})

it('resizes the game renderer on window/orientation changes and stops listening after unmount', async () => {
  const page = await mountStage()
  const game = mocks.instances[0]
  await settle()
  const canvas = page.get('canvas').element as HTMLCanvasElement
  const dpr = window.devicePixelRatio || 1

  Object.defineProperty(canvas, 'clientWidth', { configurable: true, value: 390 })
  Object.defineProperty(canvas, 'clientHeight', { configurable: true, value: 844 })
  window.dispatchEvent(new Event('resize'))
  await nextTick()
  expect(game.resizeCalls.at(-1)).toEqual([390, 844, dpr])

  Object.defineProperty(canvas, 'clientWidth', { configurable: true, value: 844 })
  Object.defineProperty(canvas, 'clientHeight', { configurable: true, value: 390 })
  window.dispatchEvent(new Event('orientationchange'))
  await nextTick()
  expect(game.resizeCalls.at(-1)).toEqual([844, 390, dpr])

  const callsBeforeUnmount = game.resizeCalls.length
  page.unmount()
  wrapper = null
  window.dispatchEvent(new Event('resize'))
  window.dispatchEvent(new Event('orientationchange'))
  await nextTick()
  expect(game.resizeCalls).toHaveLength(callsBeforeUnmount)
})

it('does not show the rotate prompt for portrait fine-pointer desktop windows', async () => {
  installMatchMedia({ coarse: false, portrait: true })
  const page = await mountStage()
  await settle()
  await page.findAll('button').find((button: any) => button.text() === 'Play')!.trigger('click')
  await nextTick()
  expect(page.text()).not.toContain('Rotate your device to landscape')
  expect(page.findAll('button').find((button: any) => button.text() === 'Fire')).toBeFalsy()
})

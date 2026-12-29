import { expect, it } from 'vitest'
import { AudioManager } from '~/game/audio'
import type { AudioContextLike } from '~/game/audio'
import type { SimEvent } from '~/game/types'

class FakeParam {
  value = 0
  setValueAtTime(value: number) {
    this.value = value
  }

  exponentialRampToValueAtTime(value: number) {
    this.value = value
  }
}

class FakeGain {
  gain = new FakeParam()
  connected: unknown[] = []
  connect(destination: unknown) {
    this.connected.push(destination)
    return destination
  }

  disconnect() {}
}

class FakeOscillator {
  type = 'sine'
  frequency = new FakeParam()
  connected: unknown[] = []
  starts = 0
  stops = 0
  connect(destination: unknown) {
    this.connected.push(destination)
    return destination
  }

  start() {
    this.starts += 1
  }

  stop() {
    this.stops += 1
  }
}

class FakeBufferSource {
  buffer: unknown = null
  connected: unknown[] = []
  starts = 0
  connect(destination: unknown) {
    this.connected.push(destination)
    return destination
  }

  start() {
    this.starts += 1
  }

  stop() {}
}

class FakeContext implements AudioContextLike {
  currentTime = 0
  sampleRate = 8000
  destination: unknown = { name: 'speakers' }
  state = 'suspended'
  resumeCalls = 0
  closeCalls = 0
  oscillators: FakeOscillator[] = []
  gains: FakeGain[] = []
  bufferSources: FakeBufferSource[] = []
  src = () => this

  resume() {
    this.resumeCalls += 1
    this.state = 'running'
    return Promise.resolve()
  }

  close() {
    this.closeCalls += 1
  }

  createOscillator() {
    const oscillator = new FakeOscillator()
    this.oscillators.push(oscillator)
    return oscillator
  }

  createGain() {
    const gain = new FakeGain()
    this.gains.push(gain)
    return gain
  }

  createBuffer(_channels: number, length: number) {
    const data = new Float32Array(length)
    return { getChannelData: () => data }
  }

  createBufferSource() {
    const source = new FakeBufferSource()
    this.bufferSources.push(source)
    return source
  }
}

const allSimEvents: SimEvent[] = [
  { type: 'phase-intro', phaseIndex: 0, phaseId: 'swarm', title: 'Swarm', introText: 'Go', durationTicks: 60 },
  { type: 'phase-started', phaseIndex: 0, phaseId: 'swarm', timerTicks: 5400 },
  { type: 'phase-cleared', phaseIndex: 0, phaseId: 'swarm', timeBonus: 100, clearBonus: 250, score: 350 },
  { type: 'run-ended', result: { outcome: 'win', score: 4000, phaseId: 'boss', phaseIndex: 2, kills: 10, durationTicks: 100, deaths: 0, allyDeaths: 0 } },
  { type: 'run-ended', result: { outcome: 'run-over', score: 10, phaseId: 'swarm', phaseIndex: 0, kills: 1, durationTicks: 10, deaths: 0, allyDeaths: 0 } },
  { type: 'enemy-killed', id: 'e1', kind: 'skitter', x: 0, z: 0, volatile: false, points: 10 },
  { type: 'shot-fired', ownerId: 'p0', weapon: 'cannon', x: 0, y: 1, z: 0 },
  { type: 'shot-fired', ownerId: 'p0', weapon: 'rotary', x: 0, y: 1, z: 0 },
  { type: 'shot-fired', ownerId: 'p0', weapon: 'siege-rocket', x: 0, y: 1, z: 0 },
  { type: 'shot-fired', ownerId: 'e1', weapon: 'enemy', x: 0, y: 1, z: 0 },
  { type: 'explosion', x: 0, y: 1, z: 0, radius: 4 },
  { type: 'pickup-spawned', id: 'pk-1', kind: 'rotary', x: 0, z: 0 },
  { type: 'pickup-collected', id: 'pk-1', kind: 'rotary' },
  { type: 'tank-damaged', participantId: 'p0', hp: 80 },
  { type: 'tank-destroyed', participantId: 'p0', x: 0, z: 0 },
  { type: 'tank-respawned', participantId: 'p0', x: 0, z: 0 },
  { type: 'lock-changed', targetId: 'e1' },
  { type: 'lock-changed', targetId: null },
  { type: 'prop-destroyed', id: 'prop', defIndex: 0, x: 0, z: 0, points: 5 },
  { type: 'building-collapsed', id: 'tower', defIndex: 0, x: 0, z: 0, points: 200 },
  { type: 'boss-staggered', id: 'boss', ticks: 90 },
]

it('unlock creates the context and resumes only once; volumes clamp and apply', async () => {
  const contexts: FakeContext[] = []
  let factoryCalls = 0
  const manager = new AudioManager(() => {
    factoryCalls += 1
    const ctx = new FakeContext()
    contexts.push(ctx)
    return ctx
  })
  await manager.unlock()
  await manager.unlock()
  expect(factoryCalls).toBe(1)
  expect(contexts).toHaveLength(1)
  expect(contexts[0]!.resumeCalls).toBe(1)
  const [sfxMaster, musicMaster] = contexts[0]!.gains
  expect(sfxMaster).toBeTruthy()
  expect(musicMaster).toBeTruthy()
  expect(sfxMaster!.gain.value).toBe(0.7)
  expect(musicMaster!.gain.value).toBe(0.5)

  manager.setVolumes(2, -1)
  expect(sfxMaster!.gain.value).toBe(1)
  expect(musicMaster!.gain.value).toBe(0)
  manager.setVolumes(0.25, 0.6)
  expect(sfxMaster!.gain.value).toBe(0.25)
  expect(musicMaster!.gain.value).toBe(0.6)
  manager.setVolumes(Number.NaN, Number.POSITIVE_INFINITY)
  expect(sfxMaster!.gain.value).toBe(0.25)
  expect(musicMaster!.gain.value).toBe(0.6)
  manager.dispose()
})

it('schedules voices for sim and synthetic events, plays music, and is silent after dispose', async () => {
  const ctx = new FakeContext()
  const manager = new AudioManager(() => ctx)
  await manager.unlock()
  const baseOscillators = ctx.oscillators.length
  const baseBuffers = ctx.bufferSources.length
  for (const event of allSimEvents) manager.play(event)
  for (const name of ['ui-click', 'lock-on', 'phase-start', 'phase-clear'] as const) manager.play(name)
  expect(ctx.oscillators.length + ctx.bufferSources.length).toBeGreaterThan(baseOscillators + baseBuffers)
  expect(ctx.oscillators.every((osc) => osc.starts >= 1)).toBe(true)

  const beforeMusic = ctx.oscillators.length
  manager.setMusic(true)
  expect(ctx.oscillators.length).toBeGreaterThan(beforeMusic)
  manager.setMusic(false)

  manager.dispose()
  expect(ctx.closeCalls).toBe(1)
  const oscillatorsAtDispose = ctx.oscillators.length
  const buffersAtDispose = ctx.bufferSources.length
  for (const event of allSimEvents) manager.play(event)
  manager.play('ui-click')
  manager.setMusic(true)
  manager.setVolumes(0.1, 0.1)
  await manager.unlock()
  expect(ctx.oscillators.length).toBe(oscillatorsAtDispose)
  expect(ctx.bufferSources.length).toBe(buffersAtDispose)
  expect(ctx.resumeCalls).toBe(1)
})

it('is a safe no-op when Web Audio is unavailable', async () => {
  let factoryCalls = 0
  const manager = new AudioManager(() => {
    factoryCalls += 1
    return null
  })
  await manager.unlock()
  await manager.unlock()
  for (const event of allSimEvents) manager.play(event)
  manager.play('ui-click')
  manager.setVolumes(2, -1)
  manager.setMusic(true)
  manager.setMusic(false)
  manager.dispose()
  manager.play('lock-on')
  expect(factoryCalls).toBe(1)
})

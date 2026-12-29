import { expect, it } from 'vitest'
import { GameLoop } from '~/game/loop'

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

function makeLoop(raf: FakeRaf, opts: { paused?: boolean; maxFrameSeconds?: number } = {}) {
  let ticks = 0
  const alphas: number[] = []
  const loop = new GameLoop({
    onTick: () => {
      ticks += 1
    },
    onRender: (alpha) => {
      alphas.push(alpha)
    },
    now: raf.now,
    raf: raf.raf,
    cancelRaf: raf.cancelRaf,
    maxFrameSeconds: opts.maxFrameSeconds,
  })
  return { loop, get ticks() { return ticks }, alphas }
}

it('runs 4 frames of 0.05s at 60 Hz as 12 fixed ticks with alpha in [0,1)', () => {
  const raf = new FakeRaf()
  const ctx = makeLoop(raf)
  const { loop, alphas } = ctx
  loop.start()
  expect(loop.isRunning()).toBe(true)
  expect(raf.pending).toBe(1)
  for (let index = 0; index < 4; index += 1) raf.frame(50)
  expect(ctx.ticks).toBe(12)
  expect(alphas).toHaveLength(4)
  expect(alphas.every((alpha) => alpha >= 0 && alpha < 1)).toBe(true)
})

it('clamps a 1 second stall to 0.25s (15 ticks) and preserves alpha', () => {
  const raf = new FakeRaf()
  const ctx = makeLoop(raf)
  const { loop, alphas } = ctx
  loop.start()
  raf.frame(1000)
  expect(ctx.ticks).toBe(15)
  expect(alphas.at(-1)).toBeGreaterThanOrEqual(0)
  expect(alphas.at(-1)).toBeLessThan(1)

  const raf2 = new FakeRaf()
  const custom = makeLoop(raf2, { maxFrameSeconds: 0.1 })
  custom.loop.start()
  raf2.frame(500)
  expect(custom.ticks).toBe(6)
})

it('pause stops ticks without advancing accumulated time and resets the accumulator', () => {
  const raf = new FakeRaf()
  const ctx = makeLoop(raf)
  const { loop, alphas } = ctx
  loop.start()
  raf.frame(25) // 1 tick, 0.0083s remainder
  expect(ctx.ticks).toBe(1)
  loop.setPaused(true)
  expect(loop.isPaused()).toBe(true)
  raf.frame(50)
  raf.frame(50)
  expect(ctx.ticks).toBe(1)
  expect(alphas.at(-1)).toBe(0)

  loop.setPaused(false)
  raf.frame(50)
  expect(ctx.ticks).toBe(4)
})

it('stop cancels the scheduled frame and running state', () => {
  const raf = new FakeRaf()
  const ctx = makeLoop(raf)
  const { loop } = ctx
  loop.start()
  expect(raf.pending).toBe(1)
  loop.stop()
  expect(loop.isRunning()).toBe(false)
  expect(raf.pending).toBe(0)
  raf.frame(50)
  expect(ctx.ticks).toBe(0)
  loop.start()
  raf.frame(50)
  expect(ctx.ticks).toBe(3)
})

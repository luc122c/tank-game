import { expect, it } from 'vitest'
import { InputManager } from '~/game/input'
import type { GamepadLike } from '~/game/input'

type Listener = (event: Record<string, unknown>) => void

class FakeTarget {
  listeners = new Map<string, Set<Listener>>()
  addEventListener(type: string, listener: Listener) {
    const set = this.listeners.get(type) ?? new Set<Listener>()
    set.add(listener)
    this.listeners.set(type, set)
  }

  removeEventListener(type: string, listener: Listener) {
    this.listeners.get(type)?.delete(listener)
  }

  dispatch(type: string, event: Record<string, unknown> = {}) {
    for (const listener of [...(this.listeners.get(type) ?? [])]) listener(event)
  }
}

function keyEvent(key: string, extra: Record<string, unknown> = {}) {
  return { key, code: extra.code ?? key, repeat: false, preventDefault() {}, ...extra }
}

function makePad(overrides: Partial<GamepadLike> = {}): GamepadLike {
  return {
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    connected: true,
    ...overrides,
  }
}

it('maps keyboard WASD, arrows, Space/J fire and pause edge-triggering', () => {
  const target = new FakeTarget()
  const manager = new InputManager({ target: target as unknown as EventTarget })
  manager.attach()
  expect(manager.poll().command).toEqual({ forward: false, reverse: false, left: false, right: false, fire: false, pause: false })

  const cases: [string, string, string][] = [
    ['w', 'forward', 'W'],
    ['ArrowUp', 'forward', 'Up'],
    ['s', 'reverse', 'S'],
    ['ArrowDown', 'reverse', 'Down'],
    ['a', 'left', 'A'],
    ['ArrowLeft', 'left', 'Left'],
    ['d', 'right', 'D'],
    ['ArrowRight', 'right', 'Right'],
  ]
  for (const [key, field] of cases) {
    target.dispatch('keydown', keyEvent(key))
    expect(manager.poll().command[field as keyof ReturnType<InputManager['poll']>['command']]).toBe(true)
    target.dispatch('keyup', keyEvent(key))
    expect(manager.poll().command[field as keyof ReturnType<InputManager['poll']>['command']]).toBe(false)
  }

  for (const key of [' ', 'Space', 'j', 'J']) {
    target.dispatch('keydown', keyEvent(key, { code: key === 'Space' ? 'Space' : key }))
    expect(manager.poll().command.fire).toBe(true)
    target.dispatch('keyup', keyEvent(key, { code: key === 'Space' ? 'Space' : key }))
    expect(manager.poll().command.fire).toBe(false)
  }

  target.dispatch('keydown', keyEvent('Escape'))
  expect(manager.poll().pausePressed).toBe(true)
  expect(manager.poll().pausePressed).toBe(false)
  target.dispatch('keydown', keyEvent('Escape', { repeat: true }))
  expect(manager.poll().pausePressed).toBe(false)
  target.dispatch('keyup', keyEvent('Escape'))
  target.dispatch('keydown', keyEvent('p'))
  expect(manager.poll().pausePressed).toBe(true)
  expect(manager.poll().pausePressed).toBe(false)
  target.dispatch('keydown', keyEvent('q'))
  expect(manager.poll().pausePressed).toBe(false)

  manager.detach()
  target.dispatch('keydown', keyEvent('w'))
  expect(manager.poll().command.forward).toBe(false)
})

it('cancels opposite movement pairs and supports mouse pointer Fire', () => {
  const target = new FakeTarget()
  const manager = new InputManager({ target: target as unknown as EventTarget })
  manager.attach()
  target.dispatch('keydown', keyEvent('w'))
  target.dispatch('keydown', keyEvent('s'))
  target.dispatch('keydown', keyEvent('a'))
  target.dispatch('keydown', keyEvent('d'))
  expect(manager.poll().command).toMatchObject({ forward: false, reverse: false, left: false, right: false })

  target.dispatch('keyup', keyEvent('w'))
  target.dispatch('keyup', keyEvent('a'))
  target.dispatch('keyup', keyEvent('s'))
  target.dispatch('keyup', keyEvent('d'))
  expect(manager.poll().command).toMatchObject({ forward: false, reverse: false, left: false, right: false })

  target.dispatch('pointerdown', { button: 0, pointerType: 'mouse', preventDefault() {} })
  expect(manager.poll().command.fire).toBe(true)
  target.dispatch('pointerup', { button: 0 })
  expect(manager.poll().command.fire).toBe(false)
  target.dispatch('pointerdown', { button: 0, pointerType: 'mouse' })
  target.dispatch('pointercancel', { button: 0 })
  expect(manager.poll().command.fire).toBe(false)
  manager.detach()
})

it('merges touch with keyboard and clear() releases all held state', () => {
  const target = new FakeTarget()
  const manager = new InputManager({ target: target as unknown as EventTarget })
  manager.attach()
  target.dispatch('keydown', keyEvent('d'))
  manager.setTouch('forward', true)
  expect(manager.poll()).toMatchObject({
    command: { forward: true, reverse: false, left: false, right: true, fire: false, pause: false },
    device: 'touch',
  })

  manager.setTouch('pause', true)
  expect(manager.poll().pausePressed).toBe(true)
  expect(manager.poll().pausePressed).toBe(false)
  manager.setTouch('pause', false)
  manager.setTouch('pause', true)
  expect(manager.poll().pausePressed).toBe(true)

  manager.clear()
  expect(manager.poll()).toMatchObject({
    command: { forward: false, reverse: false, left: false, right: false, fire: false, pause: false },
    pausePressed: false,
  })
  expect(manager.poll().command.right).toBe(false)
  manager.detach()
})

it('resumes from pause with Escape/P and gamepad Start edges', () => {
  const target = new FakeTarget()
  let pads: (GamepadLike | null)[] = [null]
  const manager = new InputManager({
    target: target as unknown as EventTarget,
    gamepadProvider: () => pads as unknown as (Gamepad | null)[],
  })
  let resumeCalls = 0
  manager.attachResume(() => {
    resumeCalls += 1
  })

  let prevented = false
  target.dispatch('keydown', keyEvent('Escape', {
    repeat: false,
    preventDefault() {
      prevented = true
    },
  }))
  expect(resumeCalls).toBe(1)
  expect(prevented).toBe(true)
  target.dispatch('keydown', keyEvent('Escape', { repeat: true }))
  expect(resumeCalls).toBe(1)
  target.dispatch('keydown', keyEvent('p'))
  expect(resumeCalls).toBe(2)
  target.dispatch('keydown', keyEvent('q'))
  expect(resumeCalls).toBe(2)

  const pad = makePad()
  pads = [pad]
  pad.buttons[9] = { pressed: true, value: 1 }
  expect(manager.pollPausedResume()).toBe(true)
  expect(manager.pollPausedResume()).toBe(false)
  pad.buttons[9] = { pressed: false, value: 0 }
  expect(manager.pollPausedResume()).toBe(false)
  pad.buttons[9] = { pressed: true, value: 1 }
  expect(manager.pollPausedResume()).toBe(true)

  pads = [null]
  expect(manager.pollPausedResume()).toBe(false)
  manager.detachResume()
  target.dispatch('keydown', keyEvent('Escape'))
  expect(resumeCalls).toBe(2)
  manager.detach()
})

it('does not turn a held gamepad Start into a new resume edge after clear/detach', () => {
  const target = new FakeTarget()
  const pad = makePad()
  const manager = new InputManager({
    target: target as unknown as EventTarget,
    gamepadProvider: () => [pad] as unknown as (Gamepad | null)[],
  })
  manager.attach()
  pad.buttons[9] = { pressed: true, value: 1 }
  expect(manager.poll().pausePressed).toBe(true)
  manager.clear()
  manager.detach()
  expect(manager.pollPausedResume()).toBe(false)
  expect(manager.pollPausedResume()).toBe(false)
  pad.buttons[9] = { pressed: false, value: 0 }
  expect(manager.pollPausedResume()).toBe(false)
  pad.buttons[9] = { pressed: true, value: 1 }
  expect(manager.pollPausedResume()).toBe(true)
  manager.detachResume()
})

it('reads gamepad sticks/buttons with deadzone, edge-triggered Start and disconnect clearing', () => {
  const target = new FakeTarget()
  let pads: (GamepadLike | null)[] = [makePad()]
  const manager = new InputManager({
    target: target as unknown as EventTarget,
    gamepadProvider: () => pads as unknown as (Gamepad | null)[],
  })
  manager.attach()
  const pad = pads[0]!

  pad.axes = [0.2, -0.2, 0, 0]
  expect(manager.poll().command).toMatchObject({ forward: false, reverse: false, left: false, right: false, fire: false })

  pad.axes = [0.8, -0.8, 0, 0]
  expect(manager.poll()).toMatchObject({
    command: { forward: true, reverse: false, left: false, right: true, fire: false, pause: false },
    device: 'gamepad',
  })
  pad.axes = [-0.8, 0.8, 0, 0]
  expect(manager.poll().command).toMatchObject({ forward: false, reverse: true, left: true, right: false })

  pad.axes = [0, 0, 0, 0]
  pad.buttons[0] = { pressed: true, value: 1 }
  expect(manager.poll().command.fire).toBe(true)
  pad.buttons[0] = { pressed: false, value: 0 }
  pad.buttons[7] = { pressed: true, value: 0.8 }
  expect(manager.poll().command.fire).toBe(true)
  pad.buttons[7] = { pressed: false, value: 0.4 }
  expect(manager.poll().command.fire).toBe(false)

  pad.buttons[12] = { pressed: true, value: 1 }
  expect(manager.poll().command.forward).toBe(true)
  pad.buttons[12] = { pressed: false, value: 0 }
  pad.buttons[9] = { pressed: true, value: 1 }
  expect(manager.poll().pausePressed).toBe(true)
  expect(manager.poll().pausePressed).toBe(false)
  pad.buttons[9] = { pressed: false, value: 0 }
  expect(manager.poll().pausePressed).toBe(false)
  pad.buttons[9] = { pressed: true, value: 1 }
  expect(manager.poll().pausePressed).toBe(true)

  pads = [null]
  pad.axes = [0.9, -0.9, 0, 0]
  pad.buttons[0] = { pressed: true, value: 1 }
  expect(manager.poll().command).toMatchObject({ forward: false, reverse: false, left: false, right: false, fire: false })
  manager.detach()
})

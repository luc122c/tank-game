import type { InputCommand } from './types'

export const INPUT_ACTIONS = ['forward', 'reverse', 'left', 'right', 'fire', 'pause'] as const
export type InputAction = (typeof INPUT_ACTIONS)[number]

export const INPUT_DEVICES = ['keyboard', 'touch', 'gamepad'] as const
export type InputDevice = (typeof INPUT_DEVICES)[number]

export type GamepadLike = {
  axes: number[]
  buttons: { pressed?: boolean; value?: number }[]
  connected?: boolean
}

export type InputPoll = {
  command: InputCommand
  pausePressed: boolean
  device: InputDevice
}

export type InputManagerOptions = {
  target?: EventTarget | null
  gamepadProvider?: () => (Gamepad | null)[]
  now?: () => number
}

type HeldState = { forward: boolean; reverse: boolean; left: boolean; right: boolean; fire: boolean }

function emptyHeld(): HeldState {
  return { forward: false, reverse: false, left: false, right: false, fire: false }
}

function emptyCommand(): InputCommand {
  return { forward: false, reverse: false, left: false, right: false, fire: false, pause: false }
}

export class InputManager {
  private readonly target: EventTarget | null
  private readonly gamepadProvider: () => (Gamepad | null)[]
  private attached = false
  private device: InputDevice = 'keyboard'
  private keyboard: HeldState = emptyHeld()
  private touch: HeldState & { pause: boolean } = { ...emptyHeld(), pause: false }
  private pointerFire = false
  private pauseQueued = false
  private pauseKeyHeld = false
  private gamepadStartHeld = false
  private resumeCallback: (() => void) | null = null

  constructor(opts: InputManagerOptions = {}) {
    this.target = opts.target !== undefined
      ? opts.target
      : (typeof window !== 'undefined' ? window : null)
    this.gamepadProvider = opts.gamepadProvider ?? (() => {
      if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
        return navigator.getGamepads()
      }
      return []
    })
  }

  attach(): void {
    if (this.attached || !this.target?.addEventListener) return
    this.target.addEventListener('keydown', this.onKeyDown)
    this.target.addEventListener('keyup', this.onKeyUp)
    this.target.addEventListener('pointerdown', this.onPointerDown)
    this.target.addEventListener('pointerup', this.onPointerUp)
    this.target.addEventListener('pointercancel', this.onPointerUp)
    this.target.addEventListener('blur', this.onBlur)
    this.attached = true
  }

  detach(): void {
    if (!this.attached || !this.target?.removeEventListener) {
      this.attached = false
      return
    }
    this.target.removeEventListener('keydown', this.onKeyDown)
    this.target.removeEventListener('keyup', this.onKeyUp)
    this.target.removeEventListener('pointerdown', this.onPointerDown)
    this.target.removeEventListener('pointerup', this.onPointerUp)
    this.target.removeEventListener('pointercancel', this.onPointerUp)
    this.target.removeEventListener('blur', this.onBlur)
    this.attached = false
    this.clear()
  }

  attachResume(onResume: () => void): void {
    this.detachResume()
    this.resumeCallback = onResume
    this.target?.addEventListener?.('keydown', this.onResumeKeyDown)
  }

  detachResume(): void {
    this.target?.removeEventListener?.('keydown', this.onResumeKeyDown)
    this.resumeCallback = null
  }

  pollPausedResume(): boolean {
    this.readGamepad()
    if (!this.pauseQueued) return false
    this.pauseQueued = false
    return true
  }

  setTouch(action: InputAction, pressed: boolean): void {
    if (action === 'pause') {
      if (pressed && !this.touch.pause) this.pauseQueued = true
      this.touch.pause = pressed
      if (pressed) this.device = 'touch'
      return
    }
    this.touch[action] = pressed
    if (pressed) this.device = 'touch'
  }

  clear(): void {
    this.keyboard = emptyHeld()
    this.touch = { ...emptyHeld(), pause: false }
    this.pointerFire = false
    this.pauseQueued = false
    this.pauseKeyHeld = false
  }

  poll(): InputPoll {
    const pad = this.readGamepad()
    let forward = this.keyboard.forward || this.touch.forward || pad.forward
    let reverse = this.keyboard.reverse || this.touch.reverse || pad.reverse
    let left = this.keyboard.left || this.touch.left || pad.left
    let right = this.keyboard.right || this.touch.right || pad.right
    const fire = this.keyboard.fire || this.touch.fire || pad.fire || this.pointerFire
    if (forward && reverse) {
      forward = false
      reverse = false
    }
    if (left && right) {
      left = false
      right = false
    }
    const pausePressed = this.pauseQueued
    this.pauseQueued = false
    return {
      command: { forward, reverse, left, right, fire, pause: pausePressed },
      pausePressed,
      device: this.device,
    }
  }

  private normalizeKey(key: string | undefined, code: string | undefined): InputAction | null {
    const rawKey = typeof key === 'string' ? key : ''
    const rawCode = typeof code === 'string' ? code : ''
    const lower = rawKey.length === 1 ? rawKey.toLowerCase() : rawKey
    if (lower === 'w' || rawKey === 'ArrowUp' || rawCode === 'KeyW') return 'forward'
    if (lower === 's' || rawKey === 'ArrowDown' || rawCode === 'KeyS') return 'reverse'
    if (lower === 'a' || rawKey === 'ArrowLeft' || rawCode === 'KeyA') return 'left'
    if (lower === 'd' || rawKey === 'ArrowRight' || rawCode === 'KeyD') return 'right'
    if (lower === ' ' || lower === 'spacebar' || rawKey === 'Space' || rawKey === 'Spacebar' || rawCode === 'Space' || lower === 'j' || rawCode === 'KeyJ') return 'fire'
    if (rawKey === 'Escape' || rawKey === 'Esc' || lower === 'p' || rawCode === 'KeyP') return 'pause'
    return null
  }

  private prevent(event: Event): void {
    const candidate = event as Event & { preventDefault?: () => void }
    if (typeof candidate.preventDefault === 'function') candidate.preventDefault()
  }

  private readonly onKeyDown = (event: Event): void => {
    const keyEvent = event as KeyboardEvent
    const action = this.normalizeKey(keyEvent.key, keyEvent.code)
    if (!action) return
    this.device = 'keyboard'
    if (action === 'pause') {
      if (!keyEvent.repeat && !this.pauseKeyHeld) {
        this.pauseKeyHeld = true
        this.pauseQueued = true
      }
      this.prevent(event)
      return
    }
    this.keyboard[action] = true
    this.prevent(event)
  }

  private readonly onKeyUp = (event: Event): void => {
    const keyEvent = event as KeyboardEvent
    const action = this.normalizeKey(keyEvent.key, keyEvent.code)
    if (!action) return
    if (action === 'pause') {
      this.pauseKeyHeld = false
      return
    }
    this.keyboard[action] = false
  }

  private readonly onResumeKeyDown = (event: Event): void => {
    const keyEvent = event as KeyboardEvent
    if (this.normalizeKey(keyEvent.key, keyEvent.code) !== 'pause') return
    if (keyEvent.repeat) return
    this.prevent(event)
    this.resumeCallback?.()
  }

  private readonly onPointerDown = (event: Event): void => {
    const pointer = event as PointerEvent
    if (typeof pointer.pointerType === 'string' && pointer.pointerType === 'touch') return
    if (typeof pointer.button === 'number' && pointer.button !== 0) return
    this.pointerFire = true
  }

  private readonly onPointerUp = (event: Event): void => {
    const pointer = event as PointerEvent
    if (typeof pointer.button === 'number' && pointer.button !== 0 && event.type !== 'pointercancel') return
    this.pointerFire = false
  }

  private readonly onBlur = (): void => {
    this.clear()
  }

  private readGamepad(): HeldState {
    const pads = this.gamepadProvider() ?? []
    const pad = pads.find((candidate) => candidate !== null && candidate !== undefined) as unknown as GamepadLike | undefined
    if (!pad) {
      this.gamepadStartHeld = false
      return emptyHeld()
    }
    const axes = Array.isArray(pad.axes) ? pad.axes : []
    const buttons = Array.isArray(pad.buttons) ? pad.buttons : []
    const pressed = (index: number): boolean => Boolean(buttons[index]?.pressed)
    const value = (index: number): number => Number(buttons[index]?.value ?? 0)
    const axisX = Number(axes[0] ?? 0)
    const axisY = Number(axes[1] ?? 0)
    const deadzone = 0.35
    const forward = pressed(12) || axisY < -deadzone
    const reverse = pressed(13) || axisY > deadzone
    const left = pressed(14) || axisX < -deadzone
    const right = pressed(15) || axisX > deadzone
    const fire = pressed(0) || value(7) > 0.5
    const start = pressed(9)
    if (start && !this.gamepadStartHeld) this.pauseQueued = true
    this.gamepadStartHeld = start
    if (forward || reverse || left || right || fire || start) this.device = 'gamepad'
    return { forward, reverse, left, right, fire }
  }
}

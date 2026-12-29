import { afterEach, expect, it } from 'vitest'
import { InputManager } from '~/game/input'

let manager: InputManager | null = null

afterEach(() => {
  manager?.detach()
  manager = null
})

it('attaches to window key events, maps keys, and detaches cleanly', () => {
  manager = new InputManager({ target: window })
  manager.attach()
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'w' }))
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'd' }))
  expect(manager.poll()).toMatchObject({
    command: { forward: true, reverse: false, left: false, right: true, fire: false, pause: false },
    device: 'keyboard',
  })
  window.dispatchEvent(new KeyboardEvent('keyup', { key: 'w' }))
  window.dispatchEvent(new KeyboardEvent('keyup', { key: 'd' }))
  expect(manager.poll().command).toMatchObject({ forward: false, right: false })

  window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }))
  expect(manager.poll().command.fire).toBe(true)
  window.dispatchEvent(new KeyboardEvent('keyup', { key: ' ' }))

  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  expect(manager.poll().pausePressed).toBe(true)
  expect(manager.poll().pausePressed).toBe(false)

  manager.detach()
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }))
  expect(manager.poll().command.forward).toBe(false)
})

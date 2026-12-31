<script setup lang="ts">
import { TOUCH_ARROW_PATH } from '~/data/touchIcons'
import type { InputAction } from '~/game/input'

const props = defineProps<{ scheme: 'buttons' | 'joystick' }>()
const emit = defineEmits<{ touch: [action: InputAction, pressed: boolean] }>()
const joystickRef = ref<HTMLDivElement | null>(null)
const joystickX = ref(0)
const joystickY = ref(0)
const heldDirections = new Set<InputAction>()

function press(action: InputAction): void {
  emit('touch', action, true)
}

function release(action: InputAction): void {
  emit('touch', action, false)
}

function releaseDirections(): void {
  for (const action of [...heldDirections]) release(action)
  heldDirections.clear()
  joystickX.value = 0
  joystickY.value = 0
}

function updateJoystick(event: PointerEvent): void {
  const joystick = joystickRef.value
  if (!joystick) return
  const bounds = joystick.getBoundingClientRect()
  const centerX = bounds.left + bounds.width / 2
  const centerY = bounds.top + bounds.height / 2
  const radius = bounds.width / 2
  let dx = event.clientX - centerX
  let dy = event.clientY - centerY
  const distance = Math.hypot(dx, dy)
  if (distance > radius) {
    dx = dx / distance * radius
    dy = dy / distance * radius
  }
  joystickX.value = dx
  joystickY.value = dy

  const next = new Set<InputAction>()
  const deadZone = 12
  if (dy < -deadZone) next.add('forward')
  if (dy > deadZone) next.add('reverse')
  if (dx < -deadZone) next.add('left')
  if (dx > deadZone) next.add('right')

  for (const action of heldDirections) {
    if (!next.has(action)) {
      heldDirections.delete(action)
      release(action)
    }
  }
  for (const action of next) {
    if (!heldDirections.has(action)) {
      heldDirections.add(action)
      press(action)
    }
  }
}

function startJoystick(event: PointerEvent): void {
  const joystick = event.currentTarget as HTMLDivElement
  joystick.setPointerCapture(event.pointerId)
  updateJoystick(event)
}

function endJoystick(event: PointerEvent): void {
  const joystick = event.currentTarget as HTMLDivElement
  if (joystick.hasPointerCapture(event.pointerId)) joystick.releasePointerCapture(event.pointerId)
  releaseDirections()
}

function onJoystickKey(event: KeyboardEvent, pressed: boolean): void {
  const actionByKey: Record<string, InputAction> = {
    ArrowUp: 'forward',
    ArrowDown: 'reverse',
    ArrowLeft: 'left',
    ArrowRight: 'right',
  }
  const action = actionByKey[event.key]
  if (!action) return
  event.preventDefault()
  if (pressed) press(action)
  else release(action)
}

function onButtonKey(event: KeyboardEvent, action: InputAction, pressed: boolean): void {
  if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') return
  event.preventDefault()
  if (pressed) {
    if (event.repeat) return
    press(action)
  } else {
    release(action)
  }
}
</script>

<template>
  <div class="touch-controls" aria-label="Touch controls">
    <div v-if="props.scheme === 'buttons'" class="touch-dpad" role="group" aria-label="Movement controls">
      <button
        type="button"
        class="touch-button touch-forward"
        aria-label="Forward"
        @pointerdown.prevent="press('forward')"
        @pointerup="release('forward')"
        @pointercancel="release('forward')"
        @pointerleave="release('forward')"
        @keydown="onButtonKey($event, 'forward', true)"
        @keyup="onButtonKey($event, 'forward', false)"
      >
        <svg class="touch-arrow touch-arrow--up" viewBox="0 0 512 512" aria-hidden="true" focusable="false">
          <path :d="TOUCH_ARROW_PATH" />
        </svg>
      </button>
      <button
        type="button"
        class="touch-button touch-left"
        aria-label="Left"
        @pointerdown.prevent="press('left')"
        @pointerup="release('left')"
        @pointercancel="release('left')"
        @pointerleave="release('left')"
        @keydown="onButtonKey($event, 'left', true)"
        @keyup="onButtonKey($event, 'left', false)"
      >
        <svg class="touch-arrow touch-arrow--left" viewBox="0 0 512 512" aria-hidden="true" focusable="false">
          <path :d="TOUCH_ARROW_PATH" />
        </svg>
      </button>
      <button
        type="button"
        class="touch-button touch-right"
        aria-label="Right"
        @pointerdown.prevent="press('right')"
        @pointerup="release('right')"
        @pointercancel="release('right')"
        @pointerleave="release('right')"
        @keydown="onButtonKey($event, 'right', true)"
        @keyup="onButtonKey($event, 'right', false)"
      >
        <svg class="touch-arrow touch-arrow--right" viewBox="0 0 512 512" aria-hidden="true" focusable="false">
          <path :d="TOUCH_ARROW_PATH" />
        </svg>
      </button>
      <button
        type="button"
        class="touch-button touch-reverse"
        aria-label="Reverse"
        @pointerdown.prevent="press('reverse')"
        @pointerup="release('reverse')"
        @pointercancel="release('reverse')"
        @pointerleave="release('reverse')"
        @keydown="onButtonKey($event, 'reverse', true)"
        @keyup="onButtonKey($event, 'reverse', false)"
      >
        <svg class="touch-arrow touch-arrow--down" viewBox="0 0 512 512" aria-hidden="true" focusable="false">
          <path :d="TOUCH_ARROW_PATH" />
        </svg>
      </button>
    </div>
    <div
      v-else
      ref="joystickRef"
      class="touch-joystick"
      role="group"
      aria-label="Movement joystick"
      tabindex="0"
      @pointerdown.prevent="startJoystick"
      @pointermove.prevent="updateJoystick"
      @pointerup="endJoystick"
      @pointercancel="endJoystick"
      @lostpointercapture="releaseDirections"
      @keydown="onJoystickKey($event, true)"
      @keyup="onJoystickKey($event, false)"
      @blur="releaseDirections"
    >
      <div
        class="touch-joystick-knob"
        aria-hidden="true"
        :style="{ transform: `translate(${joystickX}px, ${joystickY}px)` }"
      ></div>
    </div>
    <div class="touch-actions">
      <button
        type="button"
        class="touch-button touch-fire"
        aria-label="Fire"
        @pointerdown.prevent="press('fire')"
        @pointerup="release('fire')"
        @pointercancel="release('fire')"
        @pointerleave="release('fire')"
        @keydown="onButtonKey($event, 'fire', true)"
        @keyup="onButtonKey($event, 'fire', false)"
      >Fire</button>
      <button
        type="button"
        class="touch-button touch-pause"
        aria-label="Pause"
        @pointerdown.prevent="press('pause')"
        @pointerup="release('pause')"
        @pointercancel="release('pause')"
        @pointerleave="release('pause')"
        @keydown="onButtonKey($event, 'pause', true)"
        @keyup="onButtonKey($event, 'pause', false)"
      >Pause</button>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.touch-controls {
  position: absolute;
  inset: 0;
  z-index: 15;
  pointer-events: none;
  touch-action: none;
}

.touch-dpad,
.touch-actions {
  position: absolute;
  pointer-events: auto;
  touch-action: none;
}

.touch-dpad {
  left: calc(0.9rem + env(safe-area-inset-left));
  bottom: calc(0.9rem + env(safe-area-inset-bottom));
  display: grid;
  grid-template-columns: repeat(3, 3.4rem);
  grid-template-rows: repeat(3, 3.4rem);
  gap: 0.25rem;
}

.touch-joystick {
  position: absolute;
  left: calc(1.1rem + env(safe-area-inset-left));
  bottom: calc(1.1rem + env(safe-area-inset-bottom));
  width: 8.75rem;
  height: 8.75rem;
  display: grid;
  place-items: center;
  border: 2px solid rgba(255, 255, 255, 0.32);
  border-radius: 50%;
  background:
    radial-gradient(circle, transparent 0 31%, rgba(255, 255, 255, 0.08) 31.5% 32.5%, transparent 33%),
    rgba(var(--color-panel-rgb), 0.58);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08);
  pointer-events: auto;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;

  &-knob {
    width: 3.6rem;
    height: 3.6rem;
    border: 2px solid var(--accent-strong);
    border-radius: 50%;
    background: rgba(var(--color-primary-rgb), 0.48);
    pointer-events: none;
    transition: transform 35ms linear;
  }

  &:active &-knob {
    background: rgba(var(--color-primary-rgb), 0.7);
  }
}

.touch-actions {
  right: calc(0.9rem + env(safe-area-inset-right));
  bottom: calc(0.9rem + env(safe-area-inset-bottom));
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.5rem;
}

.touch-button {
  pointer-events: auto;
  touch-action: none;
  display: grid;
  place-items: center;
  font: inherit;
  font-size: 0.78rem;
  font-weight: 800;
  color: var(--color-text);
  background: rgba(var(--color-panel-rgb), 0.7);
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 14px;
  user-select: none;
  -webkit-user-select: none;

  &:active {
    background: rgba(var(--color-primary-rgb), 0.35);
  }
}

.touch-arrow {
  width: 1.8rem;
  height: 1.8rem;
  fill: currentColor;

  &--up { transform: rotate(180deg); }
  &--left { transform: rotate(90deg); }
  &--right { transform: rotate(-90deg); }
}

.touch-forward { grid-column: 2; grid-row: 1; }
.touch-left { grid-column: 1; grid-row: 2; }
.touch-right { grid-column: 3; grid-row: 2; }
.touch-reverse { grid-column: 2; grid-row: 3; }

.touch-fire {
  width: 6.2rem;
  height: 6.2rem;
  border-radius: 50%;
  font-size: 1.1rem;
  background: rgba(var(--color-primary-rgb), 0.42);
  border-color: var(--accent-strong);
}

.touch-pause {
  width: 4.2rem;
  height: 2.6rem;
  border-radius: 999px;
}
</style>

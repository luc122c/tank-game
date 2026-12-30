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
      >Fire</button>
      <button
        type="button"
        class="touch-button touch-pause"
        aria-label="Pause"
        @pointerdown.prevent="press('pause')"
        @pointerup="release('pause')"
        @pointercancel="release('pause')"
        @pointerleave="release('pause')"
      >Pause</button>
    </div>
  </div>
</template>

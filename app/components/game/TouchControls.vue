<script setup lang="ts">
import { TOUCH_ARROW_PATH } from '~/data/touchIcons'
import type { InputAction } from '~/game/input'

const emit = defineEmits<{ touch: [action: InputAction, pressed: boolean] }>()

function press(action: InputAction): void {
  emit('touch', action, true)
}

function release(action: InputAction): void {
  emit('touch', action, false)
}
</script>

<template>
  <div class="touch-controls" aria-label="Touch controls">
    <div class="touch-dpad" role="group" aria-label="Movement controls">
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

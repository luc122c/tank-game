<script setup lang="ts">
import { CALLSIGNS } from '~/data/callsigns'
import type { NameSelection } from '~/types/persistence'

const props = defineProps<{ modelValue: NameSelection }>()
const emit = defineEmits<{ 'update:modelValue': [value: NameSelection] }>()

function isSelected(id: string): boolean {
  return props.modelValue.kind === 'preset' && props.modelValue.nameId === id
}

function select(id: string) {
  emit('update:modelValue', { kind: 'preset', nameId: id })
}
</script>

<template>
  <div class="callsign-picker" role="group" aria-label="Callsign">
    <button
      v-for="callsign in CALLSIGNS"
      :key="callsign.id"
      type="button"
      class="callsign-option"
      :class="{ 'is-selected': isSelected(callsign.id) }"
      :aria-pressed="isSelected(callsign.id) ? 'true' : 'false'"
      @click="select(callsign.id)"
    >
      {{ callsign.label }}
    </button>
  </div>
</template>

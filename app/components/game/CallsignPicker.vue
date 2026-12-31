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

<style lang="scss" scoped>
.callsign-picker {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(5.25rem, 100%), 1fr));
  gap: 0.6rem;
}

.callsign-option {
  width: 100%;
  min-width: 0;
  min-height: 2.75rem;
  padding: 0.45rem 0.25rem;
  border-radius: var(--radius);
  border: 1px solid var(--border);
  font: inherit;
  color: var(--ink);
  background: var(--bg);
  text-align: center;
  white-space: nowrap;
  cursor: pointer;

  &.is-selected {
    border-color: var(--accent);
    box-shadow: 0 0 0 1px var(--accent);
  }
}
</style>

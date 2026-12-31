<script setup lang="ts">
import { AVATARS } from '~/data/avatars'
import type { AvatarSelection } from '~/types/persistence'
import AvatarView from '~/components/game/AvatarView.vue'

const props = defineProps<{ modelValue: AvatarSelection }>()
const emit = defineEmits<{ 'update:modelValue': [value: AvatarSelection] }>()

function isSelected(id: string): boolean {
  return props.modelValue.kind === 'preset' && props.modelValue.presetId === id
}

function select(id: string) {
  emit('update:modelValue', { kind: 'preset', presetId: id })
}
</script>

<template>
  <ul class="avatar-picker" aria-label="Avatar">
    <li v-for="avatar in AVATARS" :key="avatar.id">
      <button
        type="button"
        class="avatar-option"
        :class="{ 'is-selected': isSelected(avatar.id) }"
        :aria-label="avatar.label"
        :aria-pressed="isSelected(avatar.id) ? 'true' : 'false'"
        @click="select(avatar.id)"
      >
        <AvatarView :avatar="{ kind: 'preset', presetId: avatar.id }" :size="44" />
      </button>
    </li>
  </ul>
</template>

<style lang="scss" scoped>
.avatar-picker {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(3.5rem, 1fr));
  gap: 0.6rem;
}

.avatar-option {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0.5rem;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  font: inherit;
  color: var(--ink);
  background: var(--bg);
  cursor: pointer;

  &.is-selected {
    border-color: var(--accent);
    box-shadow: 0 0 0 1px var(--accent);
  }
}
</style>

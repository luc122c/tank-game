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
        <span class="avatar-option__label">{{ avatar.label }}</span>
      </button>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { DEFAULT_AVATAR_ID, getAvatarPreset } from '~/data/avatars'
import type { AvatarSelection } from '~/types/persistence'

const props = withDefaults(defineProps<{ avatar: AvatarSelection; size?: number }>(), { size: 40 })

const preset = computed(() => props.avatar.kind === 'preset'
  ? getAvatarPreset(props.avatar.presetId)
  : getAvatarPreset(DEFAULT_AVATAR_ID))

const accessibleLabel = computed(() => `${preset.value.label} avatar`)
</script>

<template>
  <span
    class="avatar-view"
    role="img"
    :aria-label="accessibleLabel"
    :style="{ width: `${props.size}px`, height: `${props.size}px` }"
  >
    <span
      class="avatar-view__tile"
      :style="{ backgroundColor: `${preset.color}29`, color: preset.color }"
      aria-hidden="true"
    >
      <Icon :name="preset.icon" />
    </span>
  </span>
</template>

<style scoped>
.avatar-view {
  display: inline-block;
  flex: none;
  line-height: 0;
}

.avatar-view__tile {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  border-radius: 22%;

  :deep(svg) {
    width: 75%;
    height: 75%;
  }
}
</style>

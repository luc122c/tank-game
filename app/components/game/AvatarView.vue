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
    <svg viewBox="0 0 512 512" width="100%" height="100%" aria-hidden="true" focusable="false">
      <rect x="16" y="16" width="480" height="480" rx="112" :fill="preset.color" fill-opacity="0.18" />
      <g transform="translate(64 64) scale(0.75)">
        <path v-for="(d, index) in preset.paths" :key="index" :d="d" :fill="preset.color" />
      </g>
    </svg>
  </span>
</template>

<style scoped>
.avatar-view {
  display: inline-block;
  flex: none;
  line-height: 0;
}
</style>

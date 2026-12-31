<script setup lang="ts">
import { useProfile } from '~/composables/useProfile'
import type { AvatarSelection, NameSelection } from '~/types/persistence'
import AvatarView from '~/components/game/AvatarView.vue'
import AvatarPicker from '~/components/game/AvatarPicker.vue'
import CallsignPicker from '~/components/game/CallsignPicker.vue'

const { profile, displayName, setCallsign, setAvatar } = useProfile()

function onCallsign(value: NameSelection) {
  if (value.kind === 'preset') setCallsign(value.nameId)
}

function onAvatar(value: AvatarSelection) {
  if (value.kind === 'preset') setAvatar(value.presetId)
}
</script>

<template>
  <section class="profile-editor" aria-labelledby="profile-editor-title">
    <h2 id="profile-editor-title">Profile</h2>
    <p class="profile-preview">
      <AvatarView :avatar="profile.avatar" :size="56" />
      <span>{{ displayName }}</span>
    </p>

    <h3>Callsign</h3>
    <CallsignPicker :model-value="profile.name" @update:model-value="onCallsign" />

    <h3>Avatar</h3>
    <AvatarPicker :model-value="profile.avatar" @update:model-value="onAvatar" />
  </section>
</template>

<style lang="scss" scoped>
.profile-editor {
  margin-top: 1.5rem;
  padding: 1rem;
  text-align: left;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--bg-raised);

  h3 {
    margin: 1.1rem 0 0.5rem;
    font-size: 0.95rem;
    color: var(--ink-muted);
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }
}

.profile-preview {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  font-weight: 700;
}
</style>

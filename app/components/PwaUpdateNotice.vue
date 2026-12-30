<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  visible: boolean
  runInProgress: boolean
  onLater: () => void
  onUpdate: () => void
}>()

const confirmUpdate = () => {
  if (props.runInProgress) {
    if (!window.confirm('Update now? Your current run will be lost.')) return
  }
  props.onUpdate()
}

const label = computed(() => 'A new version is available.')
</script>

<template>
  <div v-if="visible" class="pwa-update-notice" role="status" aria-live="polite">
    <p>{{ label }}</p>
    <div class="pwa-update-actions">
      <button type="button" class="button" @click="confirmUpdate">Update</button>
      <button type="button" class="button button--secondary" @click="onLater">Later</button>
    </div>
  </div>
</template>

<style scoped>
.pwa-update-notice {
  position: fixed;
  right: calc(1rem + env(safe-area-inset-right));
  bottom: calc(1rem + env(safe-area-inset-bottom));
  z-index: 40;
  max-width: 20rem;
  padding: 0.85rem 1rem;
  border: 1px solid var(--accent-strong);
  border-radius: 14px;
  background: rgba(var(--color-panel-rgb), 0.96);
  color: var(--color-text);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
}

.pwa-update-notice p {
  margin: 0 0 0.65rem;
  font-weight: 800;
}

.pwa-update-actions {
  display: flex;
  gap: 0.5rem;
}
</style>

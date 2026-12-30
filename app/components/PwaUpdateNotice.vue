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

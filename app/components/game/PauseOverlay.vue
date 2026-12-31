<script setup lang="ts">
import SettingsPanel from '~/components/game/SettingsPanel.vue'
import ProfileEditor from '~/components/game/ProfileEditor.vue'

const emit = defineEmits<{ resume: []; restart: []; quit: [] }>()
</script>

<template>
  <section class="overlay pause-overlay" aria-labelledby="pause-title">
    <h2 id="pause-title">Paused</h2>
    <div class="button-row">
      <button type="button" class="button" @click="emit('resume')">Resume</button>
      <button type="button" class="button button--secondary" @click="emit('restart')">Restart</button>
      <button type="button" class="button button--secondary" @click="emit('quit')">Quit</button>
    </div>

    <SettingsPanel />
    <ProfileEditor />
  </section>
</template>

<style lang="scss" scoped>
.pause-overlay {
  width: min(100%, 44rem);
  margin: auto;
  padding: 1.25rem;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: rgba(var(--color-panel-rgb), 0.94);

  h2 {
    margin-bottom: 0.35rem;
  }
}

@media (max-height: 32rem) {
  .pause-overlay {
    padding: 0.85rem;
  }
}
</style>

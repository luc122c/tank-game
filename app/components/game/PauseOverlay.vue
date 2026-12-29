<script setup lang="ts">
import { useSettings } from '~/composables/useSettings'
import ProfileEditor from '~/components/game/ProfileEditor.vue'

const emit = defineEmits<{ resume: []; restart: []; quit: [] }>()
const { settings, setSfxVolume, setMusicVolume, setReducedMotion, setQuality } = useSettings()
const qualities = [
  { id: 'auto', label: 'Auto' },
  { id: 'high', label: 'High' },
  { id: 'low', label: 'Low' },
] as const

function onSfxInput(event: Event): void {
  const value = Number((event.target as HTMLInputElement).value)
  if (Number.isFinite(value)) setSfxVolume(value)
}

function onMusicInput(event: Event): void {
  const value = Number((event.target as HTMLInputElement).value)
  if (Number.isFinite(value)) setMusicVolume(value)
}
</script>

<template>
  <section class="overlay pause-overlay" aria-labelledby="pause-title">
    <h2 id="pause-title">Paused</h2>
    <div class="button-row">
      <button type="button" class="button" @click="emit('resume')">Resume</button>
      <button type="button" class="button button--secondary" @click="emit('restart')">Restart</button>
      <button type="button" class="button button--secondary" @click="emit('quit')">Quit</button>
    </div>

    <div class="settings-grid">
      <label class="setting-row">
        <span>SFX volume</span>
        <input
          type="range"
          min="0"
          max="1"
          step="0.1"
          :value="settings.sfxVolume"
          aria-label="SFX volume"
          @input="onSfxInput"
        >
      </label>
      <label class="setting-row">
        <span>Music volume</span>
        <input
          type="range"
          min="0"
          max="1"
          step="0.1"
          :value="settings.musicVolume"
          aria-label="Music volume"
          @input="onMusicInput"
        >
      </label>
      <div class="setting-row" role="group" aria-label="Quality">
        <span>Quality</span>
        <button
          v-for="quality in qualities"
          :key="quality.id"
          type="button"
          class="pill-button"
          :aria-pressed="settings.quality === quality.id ? 'true' : 'false'"
          @click="setQuality(quality.id)"
        >
          {{ quality.label }}
        </button>
      </div>
      <button
        type="button"
        class="pill-button"
        :aria-pressed="settings.reducedMotion ? 'true' : 'false'"
        @click="setReducedMotion(!settings.reducedMotion)"
      >
        Reduced motion: {{ settings.reducedMotion ? 'On' : 'Off' }}
      </button>
    </div>

    <ProfileEditor />
  </section>
</template>

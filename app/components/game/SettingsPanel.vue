<script setup lang="ts">
import { useSettings } from '~/composables/useSettings'

const { settings, setSfxVolume, setMusicVolume, setVolumes, setReducedMotion, setQuality, setTouchControls } = useSettings()
const qualities = [
  { id: 'auto', label: 'Auto' },
  { id: 'high', label: 'High' },
  { id: 'low', label: 'Low' },
] as const

const soundOn = computed(() => settings.value.sfxVolume > 0 || settings.value.musicVolume > 0)

function toggleSound(): void {
  if (soundOn.value) setVolumes(0, 0)
  else setVolumes(0.7, 0.5)
}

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
  <div class="settings-grid">
    <button
      type="button"
      class="pill-button"
      :aria-pressed="soundOn ? 'true' : 'false'"
      @click="toggleSound"
    >
      Sound: {{ soundOn ? 'On' : 'Off' }}
    </button>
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
    <div class="setting-row" role="group" aria-label="Touch controls">
      <span>Touch controls</span>
      <button
        type="button"
        class="pill-button"
        :aria-pressed="settings.touchControls === 'buttons' ? 'true' : 'false'"
        @click="setTouchControls('buttons')"
      >
        Buttons
      </button>
      <button
        type="button"
        class="pill-button"
        :aria-pressed="settings.touchControls === 'joystick' ? 'true' : 'false'"
        @click="setTouchControls('joystick')"
      >
        Joystick
      </button>
    </div>
  </div>
</template>

<style scoped>
.settings-grid {
  display: grid;
  gap: 0.65rem;
  margin-top: 0;
  text-align: left;
}

.setting-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 0.75rem;
}
</style>

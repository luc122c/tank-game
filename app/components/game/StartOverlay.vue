<script setup lang="ts">
import ProfileEditor from '~/components/game/ProfileEditor.vue'
import ScoreBoard from '~/components/game/ScoreBoard.vue'
import SettingsPanel from '~/components/game/SettingsPanel.vue'
import { useProfile } from '~/composables/useProfile'
import { useScores } from '~/composables/useScores'
import { CITY_LEVEL } from '~/game/levels/city'

const props = defineProps<{
  bestScore: number | null
  onPlay: () => void
  onHowToPlay?: () => void
}>()

const { displayName } = useProfile()
const scores = useScores()
const showTopScores = ref(false)
const showSettings = ref(false)
const topResults = computed(() => scores.top(CITY_LEVEL.id).value)

const gameModes = [
  { id: 'pve', label: 'PvE', detail: 'Squad co-op', available: true },
  { id: 'pvp', label: 'PvP', detail: 'Coming soon', available: false },
  { id: 'team-pvp', label: 'Team PvP', detail: 'Coming soon', available: false },
] as const

const levels = [
  { id: CITY_LEVEL.id, label: CITY_LEVEL.displayName, detail: 'Available', available: true },
  { id: 'ruins', label: 'Ruins', detail: 'Coming soon', available: false },
  { id: 'industrial', label: 'Industrial Complex', detail: 'Coming soon', available: false },
  { id: 'harbour', label: 'Harbour', detail: 'Coming soon', available: false },
] as const

function play(): void {
  props.onPlay()
}

function howToPlay(): void {
  props.onHowToPlay?.()
}
</script>

<template>
  <section class="overlay start-overlay" aria-labelledby="start-title">
    <p class="eyebrow">Four-tank squad · city district</p>
    <h2 id="start-title">Ready, {{ displayName }}?</h2>
    <p class="muted">You lead Alpha, Bravo and Charlie: clear 100 robots, break the mini-boss, then bring down the boss.</p>

    <section class="choice-section" aria-labelledby="game-mode-title">
      <h3 id="game-mode-title">Game Mode</h3>
      <div class="choice-grid">
        <button
          v-for="mode in gameModes"
          :key="mode.id"
          type="button"
          class="choice-card"
          :class="{ 'is-selected': mode.available }"
          :disabled="!mode.available"
          :aria-pressed="mode.available ? 'true' : 'false'"
        >
          <span class="choice-card__title">{{ mode.label }}</span>
          <span class="choice-card__detail">{{ mode.detail }}</span>
        </button>
      </div>
    </section>

    <section class="choice-section" aria-labelledby="level-title">
      <h3 id="level-title">Level</h3>
      <div class="choice-grid">
        <button
          v-for="level in levels"
          :key="level.id"
          type="button"
          class="choice-card"
          :class="{ 'is-selected': level.available }"
          :disabled="!level.available"
          :aria-pressed="level.available ? 'true' : 'false'"
        >
          <span class="choice-card__title">{{ level.label }}</span>
          <span class="choice-card__detail">{{ level.detail }}</span>
        </button>
      </div>
    </section>

    <div class="button-row">
      <button type="button" class="button" @click="play">Play</button>
      <NuxtLink to="/how-to-play" class="button button--secondary" @click="howToPlay">How to Play</NuxtLink>
    </div>

    <p>Best local score: <strong>{{ props.bestScore ?? 'No runs yet' }}</strong></p>

    <div class="button-row">
      <button
        type="button"
        class="button button--secondary"
        :aria-expanded="showTopScores ? 'true' : 'false'"
        @click="showTopScores = !showTopScores"
      >
        {{ showTopScores ? 'Hide top scores' : 'Top scores' }}
      </button>
      <button
        type="button"
        class="button button--secondary"
        :aria-expanded="showSettings ? 'true' : 'false'"
        @click="showSettings = !showSettings"
      >
        {{ showSettings ? 'Hide settings' : 'Settings' }}
      </button>
    </div>

    <section v-if="showSettings" class="settings-panel" aria-label="Settings">
      <h3>Settings</h3>
      <SettingsPanel />
    </section>

    <ScoreBoard v-if="showTopScores" :results="topResults" title="Top scores" />
    <ProfileEditor />

    <p class="link-row">
      <NuxtLink to="/credits">Credits</NuxtLink>
    </p>
  </section>
</template>

<style lang="scss" scoped>
.start-overlay {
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
  .start-overlay {
    padding: 0.85rem;
  }
}

.choice-section {
  margin-top: 1.25rem;
  text-align: left;

  h3 {
    margin: 0 0 0.5rem;
    font-size: 0.85rem;
    color: var(--ink-muted);
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }
}

.choice-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(8.5rem, 1fr));
  gap: 0.6rem;
}

.choice-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.15rem;
  min-height: 3.6rem;
  padding: 0.55rem 0.75rem;
  font: inherit;
  color: var(--ink);
  text-align: left;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  cursor: pointer;

  &.is-selected {
    border-color: var(--accent);
    box-shadow: 0 0 0 1px var(--accent);
  }

  &:disabled {
    color: var(--ink-muted);
    background: rgba(var(--color-black-rgb), 0.35);
    opacity: 0.55;
    cursor: not-allowed;
  }

  &__title {
    font-weight: 700;
  }

  &__detail {
    font-size: 0.78rem;
    color: var(--ink-muted);
  }
}

.settings-panel {
  margin-top: 1.25rem;
  padding: 1rem;
  text-align: left;
  background: var(--bg-raised);
  border: 1px solid var(--border);
  border-radius: var(--radius);
}

.settings-panel h3 {
  margin: 0 0 0.5rem;
  font-size: 0.85rem;
  color: var(--ink-muted);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
</style>

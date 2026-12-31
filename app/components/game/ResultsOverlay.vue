<script setup lang="ts">
import AvatarView from '~/components/game/AvatarView.vue'
import ScoreBoard from '~/components/game/ScoreBoard.vue'
import type { RunResult } from '~/game/storage/scoreBook'

defineProps<{
  result: RunResult
  personalBest: boolean
  rank: number
  topResults: RunResult[]
}>()

const emit = defineEmits<{ retry: []; home: [] }>()

function formatTime(ms: number): string {
  const totalSeconds = Math.max(0, Math.round(ms / 1000))
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, '0')}`
}
</script>

<template>
  <section class="overlay results-overlay" aria-labelledby="results-title">
    <p class="eyebrow">{{ result.outcome === 'win' ? 'Mission complete' : 'Timer expired' }}</p>
    <h2 id="results-title">{{ result.outcome === 'win' ? 'WIN' : 'RUN OVER' }}</h2>

    <p class="results-profile">
      <AvatarView :avatar="result.avatar" :size="48" />
      <strong>{{ result.alias }}</strong>
      <span v-if="personalBest" class="badge">NEW BEST</span>
    </p>

    <dl class="results-stats">
      <div><dt>Score</dt><dd>{{ result.score }}</dd></div>
      <div><dt>Rank</dt><dd>#{{ rank }}</dd></div>
      <div><dt>Phase</dt><dd>{{ result.phaseReached }}</dd></div>
      <div><dt>Kills</dt><dd>{{ result.kills }}</dd></div>
      <div><dt>Time</dt><dd>{{ formatTime(result.durationMs) }}</dd></div>
      <div><dt>Deaths</dt><dd>{{ result.deaths }}</dd></div>
    </dl>
    <p class="results-squad">Wingmen down: {{ result.allyDeaths }}</p>

    <div class="button-row">
      <button type="button" class="button" @click="emit('retry')">Retry</button>
      <button type="button" class="button button--secondary" @click="emit('home')">Home</button>
    </div>

    <ScoreBoard :results="topResults" title="Top scores" />
  </section>
</template>

<style lang="scss" scoped>
.results-overlay {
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
  .results-overlay {
    padding: 0.85rem;
  }
}

.results-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(6.5rem, 1fr));
  gap: 0.5rem;
  margin: 1rem 0 0.5rem;
}

.results-stats div {
  padding: 0.5rem;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: rgba(var(--color-panel-rgb), 0.76);
}

.results-stats dt {
  color: var(--ink-muted);
  font-size: 0.78rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.results-stats dd {
  margin: 0.15rem 0 0;
  font-size: 1.1rem;
  font-weight: 800;
}

.results-profile {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.65rem;
  margin-bottom: 0.5rem;
}

.results-squad {
  margin: 0.35rem 0 0;
  color: var(--ink-muted);
}
</style>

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

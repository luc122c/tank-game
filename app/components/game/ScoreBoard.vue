<script setup lang="ts">
import { computed } from 'vue'
import AvatarView from '~/components/game/AvatarView.vue'
import type { RunResult } from '~/game/storage/scoreBook'

const props = withDefaults(defineProps<{ results: RunResult[]; limit?: number; title?: string }>(), {
  limit: 10,
  title: 'Top scores',
})

const shown = computed(() => props.results.slice(0, Math.max(0, props.limit)))

function formatTime(ms: number): string {
  const totalSeconds = Math.max(0, Math.round(ms / 1000))
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, '0')}`
}
</script>

<template>
  <section class="score-board" :aria-label="title || 'Top scores'">
    <h2 v-if="title">{{ title }}</h2>
    <p v-if="shown.length === 0" class="muted score-empty">No runs yet</p>
    <ol v-else class="score-list" aria-label="Top scores">
      <li v-for="(result, index) in shown" :key="result.id" class="score-row">
        <span class="score-rank">#{{ index + 1 }}</span>
        <AvatarView :avatar="result.avatar" :size="34" />
        <span class="score-alias">{{ result.alias }}</span>
        <span class="score-points">{{ result.score }}</span>
        <span class="score-outcome">{{ result.outcome === 'win' ? 'Win' : 'Run Over' }}</span>
        <span class="score-phase">{{ result.phaseReached }}</span>
        <span class="score-time">{{ formatTime(result.durationMs) }}</span>
      </li>
    </ol>
  </section>
</template>

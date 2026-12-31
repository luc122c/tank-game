<script setup lang="ts">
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

<style lang="scss" scoped>
.score-board {
  margin: 1.25rem 0;
  text-align: left;

  h2 {
    font-size: 1.15rem;
    margin-bottom: 0.5rem;
  }
}

.score-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.35rem;
}

.score-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem 0.6rem;
  padding: 0.4rem 0.6rem;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: rgba(var(--color-panel-rgb), 0.76);
  font-size: 0.85rem;
}

.score-rank {
  color: var(--ink-muted);
  min-width: 2ch;
}

.score-alias {
  font-weight: 700;
}

.score-points {
  margin-left: auto;
  font-weight: 800;
  color: var(--accent-strong);
  font-variant-numeric: tabular-nums;
}

.score-outcome {
  color: var(--ink-muted);
}
</style>

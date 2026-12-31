<script setup lang="ts">
defineProps<{ title: string; text?: string }>()
</script>

<template>
  <div class="phase-card" role="status" aria-live="polite">
    <p class="eyebrow">Get ready</p>
    <h2>{{ title }}</h2>
    <p v-if="text">{{ text }}</p>
  </div>
</template>

<style lang="scss" scoped>
.phase-card {
  position: absolute;
  left: 50%;
  top: 32%;
  z-index: 10;
  transform: translate(-50%, -50%);
  min-width: min(80vw, 22rem);
  padding: 1rem 1.5rem;
  text-align: center;
  pointer-events: none;
  border: 1px solid var(--accent);
  border-radius: var(--radius);
  background: rgba(var(--color-panel-rgb), 0.86);
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.45);

  h2 {
    margin: 0;
  }

  p {
    margin: 0.3rem auto 0;
  }
}
</style>

<script setup lang="ts">
definePageMeta({ layout: 'play' })
</script>

<template>
  <section class="play-page">
    <h1 class="visually-hidden">Play</h1>
    <ClientOnly>
      <GameStage />
      <template #fallback>
        <p class="stage-fallback" role="status">Loading game…</p>
      </template>
    </ClientOnly>
  </section>
</template>

<style scoped>
.play-page {
  width: 100%;
  height: 100%;
}

.stage-fallback {
  height: 100%;
  display: grid;
  place-items: center;
  margin: 0;
  color: var(--ink-muted);
}
</style>

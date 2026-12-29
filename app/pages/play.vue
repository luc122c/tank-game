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

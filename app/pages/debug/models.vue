<script setup lang="ts">
import { SHOWCASE_MODEL_IDS } from '~/data/modelGuide'
</script>

<template>
  <section class="model-gallery-page">
    <p class="eyebrow">Debug</p>
    <h1>Model gallery</h1>
    <p class="lede">Every game model on a turntable for visual QA.</p>
    <ClientOnly>
      <GameModelViewer :model-ids="SHOWCASE_MODEL_IDS" initial-id="player-tank" label="All game models" :wireframe-toggle="true" group-tabs />
      <template #fallback>
        <p class="muted" role="status">Loading 3D model gallery…</p>
      </template>
    </ClientOnly>
    <p class="link-row">
      <NuxtLink to="/how-to-play">How to play</NuxtLink>
      <NuxtLink to="/play">Play</NuxtLink>
    </p>
  </section>
</template>

<style lang="scss" scoped>
.model-gallery-page {
  :deep(.model-viewer) {
    max-width: 56rem;
  }
}
</style>

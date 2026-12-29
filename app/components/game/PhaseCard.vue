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

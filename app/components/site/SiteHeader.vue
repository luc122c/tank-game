<script setup lang="ts">
const isDev = import.meta.dev
</script>

<template>
  <header class="site-header">
    <div class="site-header__inner">
      <NuxtLink to="/" class="site-brand">tank-game</NuxtLink>
      <nav class="site-nav" aria-label="Main">
        <NuxtLink to="/play">Play</NuxtLink>
        <NuxtLink to="/how-to-play">How to Play</NuxtLink>
        <NuxtLink to="/credits">Credits</NuxtLink>
        <NuxtLink to="/licences">Licences</NuxtLink>
        <a v-if="isDev" href="/debug/models">Debug models</a>
      </nav>
    </div>
  </header>
</template>

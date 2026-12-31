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
        <a v-if="isDev" href="/debug/models">Debug models</a>
      </nav>
    </div>
  </header>
</template>

<style lang="scss" scoped>
.site-header {
  border-bottom: 1px solid var(--border);
  background: var(--bg-raised);

  &__inner {
    width: min(100% - 2rem, var(--measure));
    margin: 0 auto;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem 1.5rem;
    padding: 0.85rem 0;
  }
}

.site-brand {
  color: var(--ink);
  font-weight: 700;
  letter-spacing: 0.04em;
  text-decoration: none;
}

.site-nav {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem 1rem;

  a {
    color: var(--ink-muted);
    text-decoration: none;

    &:hover {
      color: var(--ink);
    }

    &:focus-visible {
      color: var(--ink);
      outline: 2px solid var(--accent-strong);
      outline-offset: 3px;
    }
  }
}
</style>

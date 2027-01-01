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
        <a
          class="github-link"
          href="https://github.com/luc122c/tank-game"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Tank Game on GitHub (opens in a new tab)"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            width="24"
            height="24"
            fill="currentColor"
          >
            <path d="M12 .7a11.5 11.5 0 0 0-3.64 22.41c.58.11.79-.25.79-.56v-2.18c-3.22.7-3.9-1.37-3.9-1.37-.53-1.34-1.29-1.7-1.29-1.7-1.05-.72.08-.71.08-.71 1.16.08 1.78 1.2 1.78 1.2 1.04 1.78 2.72 1.27 3.38.97.11-.75.41-1.27.74-1.56-2.57-.29-5.27-1.29-5.27-5.74 0-1.27.45-2.3 1.19-3.12-.12-.29-.52-1.48.11-3.07 0 0 .97-.31 3.16 1.19A10.96 10.96 0 0 1 12 5.07c.98 0 1.95.13 2.87.39 2.19-1.5 3.16-1.19 3.16-1.19.63 1.59.23 2.78.11 3.07.74.82 1.19 1.85 1.19 3.12 0 4.46-2.71 5.44-5.29 5.73.42.36.79 1.07.79 2.16v3.2c0 .31.21.68.8.56A11.5 11.5 0 0 0 12 .7Z" />
          </svg>
        </a>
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
  align-items: center;
  gap: 0.35rem 1rem;

  a {
    color: var(--ink-muted);
    text-decoration: none;

    &:hover {
      color: var(--ink);
    }
  }

  .github-link {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2.75rem;
    height: 2.75rem;
    border: 1px solid transparent;
    border-radius: var(--radius);

    &:hover {
      border-color: var(--border);
      background: var(--bg);
    }

    svg {
      display: block;
    }
  }
}
</style>

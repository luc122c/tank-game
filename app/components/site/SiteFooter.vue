<template>
  <footer class="site-footer">
    <div class="site-footer__inner">
      <span>An original browser tank game. Public title still to be chosen.</span>
      <nav class="site-nav" aria-label="Footer">
        <NuxtLink to="/how-to-play">How to Play</NuxtLink>
        <NuxtLink to="/credits">Credits</NuxtLink>
        <NuxtLink to="/privacy">Privacy</NuxtLink>
      </nav>
    </div>
  </footer>
</template>

<style lang="scss" scoped>
.site-footer {
  border-top: 1px solid var(--border);
  color: var(--ink-muted);
  font-size: 0.9rem;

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
</style>

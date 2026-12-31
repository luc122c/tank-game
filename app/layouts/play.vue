<template>
  <div class="play-layout">
    <SiteHeader />
    <div class="play-layout__stage">
      <slot />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.play-layout {
  padding: 0;
  display: flex;
  flex-direction: column;
  height: 100dvh;
  min-height: 100dvh;
  background: var(--color-black);
  overflow: hidden;

  &__stage {
    flex: 1 1 auto;
    min-height: 0;
    width: min(100%, 72rem);
    margin: 0 auto;
    text-align: initial;
  }
}
</style>

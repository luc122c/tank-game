<script setup lang="ts">
import ScoreBoard from '~/components/game/ScoreBoard.vue'
import AvatarView from '~/components/game/AvatarView.vue'
import { useProfile } from '~/composables/useProfile'
import { useScores } from '~/composables/useScores'
import { CITY_LEVEL } from '~/game/levels/city'
import { useAnalytics } from '~/utils/analytics'

const { profile, displayName } = useProfile()
const analytics = useAnalytics()

function trackHowToPlay(): void {
  analytics.track('how_to_play_opened')
}
const scores = useScores()
const best = scores.best(CITY_LEVEL.id)
const topScores = scores.top(CITY_LEVEL.id)
const bestScore = computed(() => best.value?.score ?? null)
</script>

<template>
  <section class="landing">
    <p class="eyebrow">Original browser tank game</p>
    <h1>tank-game</h1>
    <p class="lede">Command a tank with three AI wingmen through one compact city arena. Clear a 100-robot swarm, bring down the mini-boss, then defeat the boss before the timers run out.</p>
    <p class="muted">The public title is still to be chosen; this is the working codename.</p>

    <p class="landing-profile">
      <AvatarView :avatar="profile.avatar" :size="44" />
      <span>Playing as <strong>{{ displayName }}</strong></span>
    </p>

    <div class="button-row">
      <NuxtLink to="/play" class="button">Play</NuxtLink>
      <NuxtLink to="/how-to-play" class="button button--secondary" @click="trackHowToPlay">How to Play</NuxtLink>
    </div>

    <p class="landing-best">
      Best local score: <strong>{{ bestScore ?? 'No runs yet' }}</strong>
    </p>

    <ScoreBoard :results="topScores" title="Top scores" />

    <p class="link-row">
      <NuxtLink to="/credits">Credits</NuxtLink>
      <NuxtLink to="/privacy">Privacy</NuxtLink>
    </p>
  </section>
</template>

<style scoped>
.landing-profile {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin-top: 1rem;
}

.landing-best {
  margin-top: 1rem;
}
</style>

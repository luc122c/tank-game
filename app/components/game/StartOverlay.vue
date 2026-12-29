<script setup lang="ts">
import { computed, ref } from 'vue'
import ProfileEditor from '~/components/game/ProfileEditor.vue'
import ScoreBoard from '~/components/game/ScoreBoard.vue'
import { useProfile } from '~/composables/useProfile'
import { useScores } from '~/composables/useScores'
import { useSettings } from '~/composables/useSettings'
import { CITY_LEVEL } from '~/game/levels/city'

const props = defineProps<{
  bestScore: number | null
  onPlay: () => void
  onHowToPlay?: () => void
}>()

const { displayName } = useProfile()
const scores = useScores()
const { settings, setVolumes } = useSettings()
const showTopScores = ref(false)
const topResults = computed(() => scores.top(CITY_LEVEL.id).value)
const soundOn = computed(() => settings.value.sfxVolume > 0 || settings.value.musicVolume > 0)

function play(): void {
  props.onPlay()
}

function howToPlay(): void {
  props.onHowToPlay?.()
}

function toggleSound(): void {
  if (soundOn.value) setVolumes(0, 0)
  else setVolumes(0.7, 0.5)
}
</script>

<template>
  <section class="overlay start-overlay" aria-labelledby="start-title">
    <p class="eyebrow">Four-tank squad · city district</p>
    <h2 id="start-title">Ready, {{ displayName }}?</h2>
    <p class="muted">You lead Alpha, Bravo and Charlie: clear 100 robots, break the mini-boss, then bring down the boss.</p>

    <div class="button-row">
      <button type="button" class="button" @click="play">Play</button>
      <NuxtLink to="/how-to-play" class="button button--secondary" @click="howToPlay">How to Play</NuxtLink>
    </div>

    <p>Best local score: <strong>{{ props.bestScore ?? 'No runs yet' }}</strong></p>

    <div class="button-row">
      <button
        type="button"
        class="button button--secondary"
        :aria-expanded="showTopScores ? 'true' : 'false'"
        @click="showTopScores = !showTopScores"
      >
        {{ showTopScores ? 'Hide top scores' : 'Top scores' }}
      </button>
      <button
        type="button"
        class="button button--secondary"
        :aria-pressed="soundOn ? 'true' : 'false'"
        @click="toggleSound"
      >
        Sound: {{ soundOn ? 'On' : 'Off' }}
      </button>
    </div>

    <ScoreBoard v-if="showTopScores" :results="topResults" title="Top scores" />
    <ProfileEditor />

    <p class="link-row">
      <NuxtLink to="/credits">Credits</NuxtLink>
      <NuxtLink to="/licences">Licences</NuxtLink>
    </p>
  </section>
</template>

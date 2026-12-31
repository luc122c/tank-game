<script setup lang="ts">
import type { Game } from '~/game/engine'
import type { RuntimeAdapters } from '~/game/engine'
import type { HudSnapshot, RunSummary } from '~/game/types'
import type { RunResult } from '~/game/storage/scoreBook'
import type { InputAction } from '~/game/input'
import { CITY_LEVEL } from '~/game/levels/city'
import { PVE_MODE } from '~/game/modes/pve'
import { useProfile } from '~/composables/useProfile'
import { useSettings } from '~/composables/useSettings'
import { useScores } from '~/composables/useScores'
import { summaryToRunResult, isForcedWebGL, resolveQuality } from '~/composables/useGameSession'
import { useOrientationGuard } from '~/composables/useOrientationGuard'
import { useAnalytics } from '~/utils/analytics'
import { reportError } from '~/utils/errorTracking'
import GameHud from '~/components/game/GameHud.vue'
import PhaseCard from '~/components/game/PhaseCard.vue'
import TouchControls from '~/components/game/TouchControls.vue'
import StartOverlay from '~/components/game/StartOverlay.vue'
import PauseOverlay from '~/components/game/PauseOverlay.vue'
import ResultsOverlay from '~/components/game/ResultsOverlay.vue'

type StageState = 'loading' | 'start' | 'playing' | 'paused' | 'results' | 'error'

const route = useRoute()
const { profile, displayName } = useProfile()
const { settings } = useSettings()
const scores = useScores()

const canvasRef = ref<HTMLCanvasElement | null>(null)
const state = ref<StageState>('loading')
const loadingProgress = ref<number | null>(null)
const hud = ref<HudSnapshot | null>(null)
const result = ref<RunResult | null>(null)
const personalBest = ref(false)
const rank = ref(1)
const errorMessage = ref('The game could not be loaded in this browser.')
const touchDetected = ref(false)
const heldTouch = new Set<InputAction>()
const analytics = useAnalytics()
const runInProgress = useState<boolean>('tank-game:run-in-progress', () => false)

let game: Game | null = null
let destroyed = false
let announcedPhaseIndex = -1
let resizeObserver: ResizeObserver | null = null
let allowLeave = false

const LEAVE_CONFIRM_MESSAGE = 'Leave the game? Your current run will be lost.'
const shouldPromptOnLeave = () => runInProgress.value && !allowLeave

function onBeforeUnload(event: BeforeUnloadEvent): void {
  if (!shouldPromptOnLeave()) return
  event.preventDefault()
  event.returnValue = ''
}

onBeforeRouteLeave(() => {
  if (!shouldPromptOnLeave() || typeof window.confirm !== 'function') return true
  return window.confirm(LEAVE_CONFIRM_MESSAGE)
})

const bestResult = scores.best(CITY_LEVEL.id)
const bestScore = computed(() => bestResult.value?.score ?? null)
const topResults = computed(() => scores.top(CITY_LEVEL.id).value)
const phaseInstruction = computed(() => {
  const current = hud.value
  return current ? CITY_LEVEL.phases[current.phaseIndex]?.intro.text : undefined
})

const loadingLabel = computed(() => {
  if (loadingProgress.value === null) return 'Loading…'
  const fraction = Math.max(0, Math.min(1, loadingProgress.value))
  return `Loading ${Math.round(fraction * 100)}%`
})

const { isCoarsePointer, showRotatePrompt } = useOrientationGuard(() => {
  if (state.value === 'playing') pauseGame()
})

const showTouchControls = computed(() => state.value === 'playing' && (isCoarsePointer.value || touchDetected.value))

function releaseHeldTouch(): void {
  for (const action of [...heldTouch]) {
    game?.setTouch(action, false)
  }
  heldTouch.clear()
}

function handleTouch(action: InputAction, pressed: boolean): void {
  if (pressed) {
    touchDetected.value = true
    heldTouch.add(action)
  } else {
    heldTouch.delete(action)
  }
  if (game) game.setTouch(action, pressed)
}

function currentQuality() {
  return resolveQuality(settings.value.quality, isCoarsePointer.value)
}

function pauseGame(): void {
  if (state.value !== 'playing') return
  releaseHeldTouch()
  game?.pause()
  state.value = 'paused'
}

async function createGame(): Promise<void> {
  let canvas = canvasRef.value
  if (!canvas) {
    await nextTick()
    canvas = canvasRef.value
  }
  if (!canvas) throw new Error('Game canvas is not available.')
  const [{ Game: GameCtor }, { GameRenderer }, { AudioManager }] = await Promise.all([
    import('~/game/engine'),
    import('~/game/render/renderer'),
    import('~/game/audio'),
  ])
  if (destroyed) return
  const forceWebGL = isForcedWebGL(route.query as unknown as Record<string, unknown>)
  const adapters: RuntimeAdapters = {
    createRenderer: (targetCanvas, opts) => new GameRenderer(targetCanvas, { ...opts, forceWebGL }),
    createAudio: () => new AudioManager(),
  }
  const quality = currentQuality()
  const nextGame = new GameCtor({
    canvas,
    quality,
    reducedMotion: settings.value.reducedMotion,
    sfxVolume: settings.value.sfxVolume,
    musicVolume: settings.value.musicVolume,
    canResume: () => !showRotatePrompt.value,
    adapters,
    callbacks: {
      onHud: (nextHud) => {
        hud.value = nextHud
        if (nextHud.stage === 'playing' && nextHud.phaseIndex !== announcedPhaseIndex) {
          announcedPhaseIndex = nextHud.phaseIndex
          const phase = CITY_LEVEL.phases[nextHud.phaseIndex]
          if (phase) {
            analytics.track('phase_reached', {
              phaseId: phase.id,
              phaseIndex: nextHud.phaseIndex,
              quality: currentQuality(),
            })
          }
        }
      },
      onResult: (summary) => {
        runInProgress.value = false
        void handleResult(summary)
      },
      onPause: (paused) => {
        if (paused) {
          heldTouch.clear()
          if (state.value === 'playing') state.value = 'paused'
        } else if (state.value === 'paused' && !showRotatePrompt.value) {
          state.value = 'playing'
        }
      },
      onLoading: (progress) => {
        loadingProgress.value = progress
      },
    },
  })
  if (destroyed) {
    nextGame.destroy()
    return
  }
  game = nextGame
}

async function handleResult(summary: RunSummary): Promise<void> {
  const run = summaryToRunResult(summary, profile.value, CITY_LEVEL.id, PVE_MODE.id)
  result.value = run
  state.value = 'results'
  analytics.track('run_ended', {
    outcome: summary.outcome,
    phaseId: summary.phaseId,
    quality: currentQuality(),
  })
  try {
    const saved = await scores.save(run)
    personalBest.value = saved.personalBest
    rank.value = saved.rank
  } catch {
    personalBest.value = false
    rank.value = 1
  }
}

function resizeGame(): void {
  const canvas = canvasRef.value
  if (!canvas || !game) return
  const width = canvas.clientWidth
  const height = canvas.clientHeight
  if (width <= 0 || height <= 0) return
  const dpr = typeof window !== 'undefined' && window.devicePixelRatio > 0 ? window.devicePixelRatio : 1
  game.resize(width, height, dpr)
}

async function prepareGame(): Promise<void> {
  state.value = 'loading'
  loadingProgress.value = null
  try {
    if (!game) await createGame()
    if (destroyed || !game) {
      if (game && !destroyed) {
        game.destroy()
        game = null
      }
      return
    }
    await game.prepare()
    if (destroyed) return
    resizeGame()
    state.value = 'start'
  } catch (error) {
    if (destroyed) return
    runInProgress.value = false
    analytics.track('game_load_failed', { quality: currentQuality() })
    reportError(error, { area: 'game-load' })
    state.value = 'error'
  }
}

async function retryPrepare(): Promise<void> {
  if (game) {
    try {
      game.destroy()
    } catch {
      // ignore
    }
    game = null
  }
  await prepareGame()
}

function startGame(): void {
  if (state.value !== 'start' || !game) return
  announcedPhaseIndex = -1
  runInProgress.value = true
  game.start()
  state.value = 'playing'
  analytics.track('run_started', { quality: currentQuality() })
}

function resumeGame(): void {
  if (state.value !== 'paused' || !game) return
  game.resume()
  state.value = 'playing'
}

function restartRun(): void {
  if (!game) return
  releaseHeldTouch()
  announcedPhaseIndex = -1
  runInProgress.value = true
  game.restart()
  result.value = null
  personalBest.value = false
  rank.value = 1
  state.value = 'playing'
  analytics.track('run_started', { quality: currentQuality() })
}

async function goHome(): Promise<void> {
  runInProgress.value = false
  allowLeave = true
  releaseHeldTouch()
  if (state.value === 'playing') game?.pause()
  try {
    await navigateTo('/')
  } finally {
    allowLeave = false
  }
}

function handleHowToPlay(): void {
  analytics.track('how_to_play_opened')
}

function onVisibilityChange(): void {
  if (typeof document !== 'undefined' && document.hidden && state.value === 'playing') pauseGame()
}

function onWindowBlur(): void {
  if (state.value === 'playing') pauseGame()
}

watch(
  () => [settings.value.quality, settings.value.reducedMotion, settings.value.sfxVolume, settings.value.musicVolume] as const,
  () => {
    if (!game) return
    game.setQuality(currentQuality())
    game.setReducedMotion(settings.value.reducedMotion)
    game.setVolumes(settings.value.sfxVolume, settings.value.musicVolume)
  },
)

onMounted(async () => {
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibilityChange)
  if (typeof window !== 'undefined') {
    window.addEventListener('beforeunload', onBeforeUnload)
    window.addEventListener('blur', onWindowBlur)
    window.addEventListener('resize', resizeGame)
    window.addEventListener('orientationchange', resizeGame)
    window.visualViewport?.addEventListener('resize', resizeGame)
  }
  await nextTick()
  if (canvasRef.value && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => resizeGame())
    resizeObserver.observe(canvasRef.value)
  }
  await prepareGame()
})

onBeforeUnmount(() => {
  destroyed = true
  runInProgress.value = false
  if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibilityChange)
  if (typeof window !== 'undefined') {
    window.removeEventListener('beforeunload', onBeforeUnload)
    window.removeEventListener('blur', onWindowBlur)
    window.removeEventListener('resize', resizeGame)
    window.removeEventListener('orientationchange', resizeGame)
    window.visualViewport?.removeEventListener('resize', resizeGame)
  }
  resizeObserver?.disconnect()
  resizeObserver = null
  releaseHeldTouch()
  try {
    game?.destroy()
  } catch {
    // ignore dispose errors
  }
  game = null
})
</script>

<template>
  <div class="game-stage" :class="{ 'game-stage--rotate': showRotatePrompt }">
    <canvas ref="canvasRef" class="game-stage__canvas" aria-label="Game arena" />

    <GameHud
      v-if="hud && (state === 'playing' || state === 'paused' || state === 'results')"
      :hud="hud"
      :profile-name="displayName"
      :avatar="profile.avatar"
      :on-pause="pauseGame"
    />
    <PhaseCard v-if="hud && state === 'playing' && hud.stage === 'intro'" :title="hud.phaseLabel" :text="phaseInstruction" />
    <TouchControls
      v-if="showTouchControls"
      :scheme="settings.touchControls"
      @touch="handleTouch"
    />

    <div v-if="state === 'loading'" class="stage-overlay stage-loading" role="status" aria-live="polite">
      <p>{{ loadingLabel }}</p>
    </div>
    <div v-else-if="state === 'start'" class="stage-overlay overlay">
      <StartOverlay
        :best-score="bestScore"
        :on-play="startGame"
        :on-how-to-play="handleHowToPlay"
      />
    </div>
    <div v-else-if="state === 'paused'" class="stage-overlay overlay">
      <PauseOverlay
        @resume="resumeGame"
        @restart="restartRun"
        @quit="goHome"
      />
    </div>
    <div v-else-if="state === 'results' && result" class="stage-overlay overlay">
      <ResultsOverlay
        :result="result"
        :personal-best="personalBest"
        :rank="rank"
        :top-results="topResults"
        @retry="restartRun"
        @home="goHome"
      />
    </div>
    <div v-else-if="state === 'error'" class="stage-overlay stage-error" role="alert">
      <h2>Could not load the game.</h2>
      <p>{{ errorMessage }}</p>
      <div class="button-row">
        <button type="button" class="button" @click="retryPrepare">Retry</button>
        <NuxtLink to="/" class="button button--secondary">Home</NuxtLink>
      </div>
    </div>

    <div v-if="showRotatePrompt" class="stage-overlay rotate-overlay" role="alertdialog" aria-modal="true" aria-label="Rotate device">
      <h2>Rotate your device to landscape</h2>
      <p>This game is played in landscape.</p>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.game-stage {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: var(--color-black);
  touch-action: pan-y;
  user-select: none;
  -webkit-user-select: none;
  overscroll-behavior: contain;

  &--rotate {
    touch-action: none;
  }

  &__canvas {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    touch-action: none;
  }
}

.stage-overlay {
  position: absolute;
  inset: 0;
  z-index: 20;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  padding: 1rem;
  overflow-y: auto;
  touch-action: pan-y;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  text-align: center;
  background: rgba(var(--color-black-rgb), 0.72);

  &.overlay {
    justify-content: flex-start;
    background: rgba(var(--color-black-rgb), 0.78);
  }

  &.rotate-overlay {
    z-index: 60;
    background: rgba(var(--color-black-rgb), 0.96);
  }
}

.stage-loading {
  p {
    font-size: clamp(1.1rem, 1rem + 1vw, 1.5rem);
    font-weight: 700;
  }
}

.stage-error {
  h2 {
    margin-bottom: 0.25rem;
  }
}
</style>

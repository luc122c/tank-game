import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRegisterSW } from 'virtual:pwa-register/vue'
import { useSkewProtection } from '#imports'

export type PwaRunActivity = {
  runInProgress: { readonly value: boolean }
}

export function usePwaUpdate(runActivity?: PwaRunActivity) {
  const pending = ref(false)
  const dismissed = ref(false)
  const updateError = ref(false)
  const skewPending = ref(false)
  const visible = computed(() => pending.value && !dismissed.value && !runActivity?.runInProgress.value)
  const offlineReady = ref(false)
  const needRefresh = ref(false)

  function later(): void {
    dismissed.value = true
  }

  function deferToSafePoint(): void {
    if (!runActivity?.runInProgress.value) dismissed.value = false
  }

  if (runActivity) {
    watch(() => runActivity.runInProgress.value, (active, previous) => {
      if (previous && !active) dismissed.value = false
    })
  }

  async function applyUpdate(): Promise<void> {
    if (needRefresh.value) {
      await updateServiceWorker()
      return
    }
    if (skewPending.value) window.location.reload()
  }

  let intervalId: ReturnType<typeof setInterval> | null = null
  let removeCurrentChunksCleanup: (() => void) | null = null
  let removeAppOutdatedCleanup: (() => void) | null = null
  let updateServiceWorker: () => Promise<void> = async () => {
    if (skewPending.value) window.location.reload()
  }

  if (!import.meta.client) {
    return {
      pending,
      dismissed,
      visible,
      offlineReady,
      needRefresh,
      updateError,
      later,
      deferToSafePoint,
      applyUpdate,
    }
  }

  const registration = useRegisterSW({
    immediate: true,
    onNeedRefresh: () => {
      needRefresh.value = true
      pending.value = true
    },
    onOfflineReady: () => {
      offlineReady.value = true
    },
    onRegisterError: () => {
      updateError.value = true
    },
  })
  needRefresh.value = registration.needRefresh.value
  offlineReady.value = registration.offlineReady.value
  updateServiceWorker = registration.updateServiceWorker

  let skewProtection: ReturnType<typeof useSkewProtection> | null = null
  try {
    skewProtection = useSkewProtection()
  } catch {
    skewProtection = null
  }

  const onSkewOutdated = () => {
    skewPending.value = true
    pending.value = true
  }

  onMounted(() => {
    if (skewProtection) {
      removeCurrentChunksCleanup = skewProtection.onCurrentChunksOutdated(onSkewOutdated)
      removeAppOutdatedCleanup = skewProtection.onAppOutdated(onSkewOutdated)
    }

    const refresh = () => {
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        void navigator.serviceWorker.ready
          .then((item) => item.update())
          .catch(() => {
            updateError.value = true
          })
      }
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refresh()
    }

    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', onVisibility)
    intervalId = setInterval(refresh, 60 * 60 * 1000)

    onBeforeUnmount(() => {
      removeCurrentChunksCleanup?.()
      removeAppOutdatedCleanup?.()
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', onVisibility)
      if (intervalId) clearInterval(intervalId)
    })
  })

  return {
    pending,
    dismissed,
    visible,
    offlineReady,
    needRefresh,
    updateError,
    later,
    deferToSafePoint,
    applyUpdate,
  }
}

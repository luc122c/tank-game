import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

export function needsLandscapePrompt(isPortrait: boolean, isCoarsePointer: boolean): boolean {
  return isPortrait && isCoarsePointer
}

export function useOrientationGuard(onBlocked?: () => void) {
  const isPortrait = ref(false)
  const isCoarsePointer = ref(false)
  const showRotatePrompt = computed(() => needsLandscapePrompt(isPortrait.value, isCoarsePointer.value))
  let blockedNotified = false
  let portraitQuery: MediaQueryList | null = null
  let coarseQuery: MediaQueryList | null = null

  function update(): void {
    isPortrait.value = Boolean(portraitQuery?.matches)
    isCoarsePointer.value = Boolean(coarseQuery?.matches)
    if (showRotatePrompt.value) {
      if (!blockedNotified) {
        blockedNotified = true
        onBlocked?.()
      }
    } else {
      blockedNotified = false
    }
  }

  const handleChange = () => update()

  onMounted(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    try {
      portraitQuery = window.matchMedia('(orientation: portrait)')
      coarseQuery = window.matchMedia('(pointer: coarse)')
      const add = (query: MediaQueryList) => {
        if (typeof query.addEventListener === 'function') query.addEventListener('change', handleChange)
        else (query as unknown as { addListener?: (cb: () => void) => void }).addListener?.(handleChange)
      }
      add(portraitQuery)
      add(coarseQuery)
      update()
    } catch {
      portraitQuery = null
      coarseQuery = null
    }
  })

  onBeforeUnmount(() => {
    const remove = (query: MediaQueryList | null) => {
      if (!query) return
      if (typeof query.removeEventListener === 'function') query.removeEventListener('change', handleChange)
      else (query as unknown as { removeListener?: (cb: () => void) => void }).removeListener?.(handleChange)
    }
    remove(portraitQuery)
    remove(coarseQuery)
    portraitQuery = null
    coarseQuery = null
  })

  return { isPortrait, isCoarsePointer, showRotatePrompt }
}

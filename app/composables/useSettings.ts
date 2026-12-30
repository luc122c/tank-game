import { useEventListener, useLocalStorage, usePreferredReducedMotion } from '@vueuse/core'
import { STORAGE_KEYS } from '~/types/persistence'
import type { GameSettings } from '~/types/settingsSchema'
import { DEFAULT_SETTINGS, initialSettings, normalizeSettings } from '~/utils/settings'
import { safeJsonSerializer } from '~/utils/storage'

const QUALITY_VALUES = ['auto', 'high', 'low'] as const satisfies readonly GameSettings['quality'][]

export function useSettings() {
  const stored = useLocalStorage<GameSettings>(STORAGE_KEYS.settings, () => initialSettings(), {
    flush: 'sync',
    writeDefaults: false,
    serializer: safeJsonSerializer,
  })
  const preferredMotion = usePreferredReducedMotion()
  const readSavedSettings = () => typeof window !== 'undefined'
    && typeof window.localStorage?.getItem === 'function'
    && window.localStorage.getItem(STORAGE_KEYS.settings) !== null
  const hasSavedSettings = ref(readSavedSettings())
  if (typeof window !== 'undefined') {
    useEventListener(window, 'storage', () => {
      hasSavedSettings.value = readSavedSettings()
    })
  }
  const settings = computed<GameSettings>(() => {
    const normalized = normalizeSettings(stored.value)
    if (hasSavedSettings.value || readSavedSettings()) return normalized
    return { ...normalized, reducedMotion: preferredMotion.value === 'reduce' }
  })

  function update(patch: Partial<GameSettings>) {
    stored.value = normalizeSettings({ ...settings.value, ...patch })
    hasSavedSettings.value = true
  }

  function setSfxVolume(value: number) {
    update({ sfxVolume: value })
  }

  function setMusicVolume(value: number) {
    update({ musicVolume: value })
  }

  function setVolumes(sfx: number, music: number) {
    update({ sfxVolume: sfx, musicVolume: music })
  }

  function setReducedMotion(value: boolean) {
    update({ reducedMotion: value })
  }

  function setQuality(value: GameSettings['quality']) {
    if (!QUALITY_VALUES.includes(value)) return
    update({ quality: value })
  }

  function setTouchControls(value: GameSettings['touchControls']) {
    if (value !== 'buttons' && value !== 'joystick') return
    update({ touchControls: value })
  }

  function resetSettings() {
    stored.value = structuredClone(DEFAULT_SETTINGS)
  }

  return { settings, setSfxVolume, setMusicVolume, setVolumes, setReducedMotion, setQuality, setTouchControls, resetSettings }
}

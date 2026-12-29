import { computed } from 'vue'
import { useLocalStorage } from '@vueuse/core'
import { STORAGE_KEYS } from '~/types/persistence'
import type { GameSettings } from '~/types/persistence'
import { DEFAULT_SETTINGS, initialSettings, normalizeSettings } from '~/utils/settings'
import { safeJsonSerializer } from '~/utils/storage'

const QUALITY_VALUES: GameSettings['quality'][] = ['auto', 'high', 'low']

export function useSettings() {
  const stored = useLocalStorage<GameSettings>(STORAGE_KEYS.settings, () => initialSettings(), {
    flush: 'sync',
    serializer: safeJsonSerializer,
  })
  const settings = computed<GameSettings>(() => normalizeSettings(stored.value))

  function update(patch: Partial<GameSettings>) {
    stored.value = normalizeSettings({ ...settings.value, ...patch })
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

  function resetSettings() {
    stored.value = structuredClone(DEFAULT_SETTINGS)
  }

  return { settings, setSfxVolume, setMusicVolume, setVolumes, setReducedMotion, setQuality, resetSettings }
}

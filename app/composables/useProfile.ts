import { computed } from 'vue'
import { useLocalStorage } from '@vueuse/core'
import { isAvatarPresetId } from '~/data/avatars'
import { isCallsignId } from '~/data/callsigns'
import { STORAGE_KEYS } from '~/types/persistence'
import type { PlayerProfile } from '~/types/persistence'
import { DEFAULT_PROFILE, normalizeProfile, resolveDisplayName } from '~/utils/profile'
import { safeJsonSerializer } from '~/utils/storage'

export function useProfile() {
  const stored = useLocalStorage<PlayerProfile>(STORAGE_KEYS.profile, () => structuredClone(DEFAULT_PROFILE), {
    flush: 'sync',
    serializer: safeJsonSerializer,
  })
  const profile = computed<PlayerProfile>(() => normalizeProfile(stored.value))
  const displayName = computed(() => resolveDisplayName(profile.value))

  function setCallsign(id: string) {
    if (!isCallsignId(id)) return
    const current = normalizeProfile(stored.value)
    stored.value = { ...current, name: { kind: 'preset', nameId: id } }
  }

  function setAvatar(id: string) {
    if (!isAvatarPresetId(id)) return
    const current = normalizeProfile(stored.value)
    stored.value = { ...current, avatar: { kind: 'preset', presetId: id } }
  }

  return { profile, displayName, setCallsign, setAvatar }
}

import { getAvatarPreset, isAvatarPresetId, DEFAULT_AVATAR_ID } from '~/data/avatars'
import { CALLSIGNS, DEFAULT_CALLSIGN_ID, isCallsignId } from '~/data/callsigns'
import type { AvatarSelection, NameSelection, PlayerProfile } from '~/types/persistence'

const MAX_CUSTOM_NAME_LENGTH = 24

export const DEFAULT_PROFILE: PlayerProfile = {
  schemaVersion: 1,
  name: { kind: 'preset', nameId: DEFAULT_CALLSIGN_ID },
  avatar: { kind: 'preset', presetId: DEFAULT_AVATAR_ID },
}

export function normalizeProfile(raw: unknown): PlayerProfile {
  const fallback = (): PlayerProfile => structuredClone(DEFAULT_PROFILE)
  try {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return fallback()
    const value = raw as Record<string, unknown>
    if (value.schemaVersion !== 1) return fallback()

    const rawName = value.name
    let name: NameSelection = { kind: 'preset', nameId: DEFAULT_CALLSIGN_ID }
    if (rawName && typeof rawName === 'object' && !Array.isArray(rawName)) {
      const candidate = rawName as Record<string, unknown>
      if (candidate.kind === 'preset' && isCallsignId(candidate.nameId)) {
        name = { kind: 'preset', nameId: candidate.nameId }
      }
    }

    const rawAvatar = value.avatar
    let avatar: AvatarSelection = { kind: 'preset', presetId: DEFAULT_AVATAR_ID }
    if (rawAvatar && typeof rawAvatar === 'object' && !Array.isArray(rawAvatar)) {
      const candidate = rawAvatar as Record<string, unknown>
      if (candidate.kind === 'preset' && isAvatarPresetId(candidate.presetId)) {
        avatar = { kind: 'preset', presetId: candidate.presetId }
      }
    }

    return { schemaVersion: 1, name, avatar }
  } catch {
    return fallback()
  }
}

export function resolveDisplayName(profile: PlayerProfile): string {
  try {
    const name = profile?.name
    if (name?.kind === 'preset') {
      return CALLSIGNS.find((callsign) => callsign.id === name.nameId)?.label ?? 'Captain'
    }
    if (name?.kind === 'custom' && typeof name.text === 'string') {
      const text = name.text.trim().slice(0, MAX_CUSTOM_NAME_LENGTH)
      if (text) return text
    }
  } catch {
    // fall through to the safe default label
  }
  return 'Captain'
}

export { getAvatarPreset }

import { gameSettingsSchema } from '~/types/persistence'
import type { GameSettings } from '~/types/persistence'

export const QUALITY_VALUES = ['auto', 'high', 'low'] as const

export const DEFAULT_SETTINGS: GameSettings = {
  schemaVersion: 1,
  sfxVolume: 0.7,
  musicVolume: 0.5,
  reducedMotion: false,
  quality: 'auto',
}

function normalizeVolume(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(1, Math.max(0, value))
}

export function systemPrefersReducedMotion(): boolean {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function initialSettings(): GameSettings {
  const settings = structuredClone(DEFAULT_SETTINGS)
  settings.reducedMotion = systemPrefersReducedMotion()
  return settings
}

export function normalizeSettings(raw: unknown): GameSettings {
  const fallback = (): GameSettings => structuredClone(DEFAULT_SETTINGS)
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return fallback()
  const value = raw as Record<string, unknown>
  const parsed = gameSettingsSchema.safeParse({
    schemaVersion: 1,
    sfxVolume: normalizeVolume(value.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
    musicVolume: normalizeVolume(value.musicVolume, DEFAULT_SETTINGS.musicVolume),
    reducedMotion: typeof value.reducedMotion === 'boolean' ? value.reducedMotion : false,
    quality: typeof value.quality === 'string' && QUALITY_VALUES.includes(value.quality as GameSettings['quality'])
      ? value.quality
      : 'auto',
  })
  return parsed.success ? parsed.data : fallback()
}

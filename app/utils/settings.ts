import type { GameSettings } from '~/types/settingsSchema'

export const QUALITY_VALUES = ['auto', 'high', 'low'] as const satisfies readonly GameSettings['quality'][]

export const DEFAULT_SETTINGS: GameSettings = {
  schemaVersion: 1,
  sfxVolume: 0.7,
  musicVolume: 0.5,
  reducedMotion: false,
  quality: 'auto',
  touchControls: 'joystick',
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
  const quality: GameSettings['quality'] =
    value.quality === 'auto' || value.quality === 'high' || value.quality === 'low'
      ? value.quality
      : 'auto'
  const normalized = {
    schemaVersion: 1,
    sfxVolume: normalizeVolume(value.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
    musicVolume: normalizeVolume(value.musicVolume, DEFAULT_SETTINGS.musicVolume),
    reducedMotion: typeof value.reducedMotion === 'boolean' ? value.reducedMotion : false,
    quality,
    touchControls: value.touchControls === 'buttons' || value.touchControls === 'joystick'
      ? value.touchControls
      : 'joystick',
  } satisfies GameSettings
  return normalized
}

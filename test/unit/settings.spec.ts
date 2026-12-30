import { expect, it, vi } from 'vitest'
import { DEFAULT_SETTINGS, initialSettings, normalizeSettings, systemPrefersReducedMotion } from '~/utils/settings'

it('uses the documented default settings', () => {
  expect(DEFAULT_SETTINGS).toEqual({
    schemaVersion: 1,
    sfxVolume: 0.7,
    musicVolume: 0.5,
    reducedMotion: false,
    quality: 'auto',
    touchControls: 'joystick',
  })
})

it('clamps volumes, rejects NaN, falls back quality and ignores unknown fields', () => {
  expect(normalizeSettings(undefined)).toEqual(DEFAULT_SETTINGS)
  expect(normalizeSettings('bad')).toEqual(DEFAULT_SETTINGS)
  expect(normalizeSettings({
    schemaVersion: 1,
    sfxVolume: 2,
    musicVolume: -1,
    reducedMotion: 'yes',
    quality: 'ultra',
    extra: true,
  })).toEqual({
    schemaVersion: 1,
    sfxVolume: 1,
    musicVolume: 0,
    reducedMotion: false,
    quality: 'auto',
    touchControls: 'joystick',
  })
  expect(normalizeSettings({
    sfxVolume: Number.NaN,
    musicVolume: Number.POSITIVE_INFINITY,
    reducedMotion: true,
    quality: 'high',
    touchControls: 'joystick',
  })).toEqual({
    schemaVersion: 1,
    sfxVolume: 0.7,
    musicVolume: 0.5,
    reducedMotion: true,
    quality: 'high',
    touchControls: 'joystick',
  })
  expect(normalizeSettings({ touchControls: 'buttons' }).touchControls).toBe('buttons')
  expect(normalizeSettings({ touchControls: 'unknown' }).touchControls).toBe('joystick')
  expect(normalizeSettings({ quality: 'low' }).quality).toBe('low')
  expect('extra' in normalizeSettings({ extra: 1 })).toBe(false)
})

it('follows the system reduced-motion preference for the initial default', () => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) })
  expect(systemPrefersReducedMotion()).toBe(true)
  expect(initialSettings().reducedMotion).toBe(true)
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) })
  expect(systemPrefersReducedMotion()).toBe(false)
  expect(initialSettings().reducedMotion).toBe(false)
  vi.unstubAllGlobals()
  expect(systemPrefersReducedMotion()).toBe(false)
  expect(initialSettings()).toEqual(DEFAULT_SETTINGS)
})

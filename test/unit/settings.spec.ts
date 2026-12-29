import { expect, it } from 'vitest'
import { DEFAULT_SETTINGS, normalizeSettings } from '~/utils/settings'

it('uses the documented default settings', () => {
  expect(DEFAULT_SETTINGS).toEqual({
    schemaVersion: 1,
    sfxVolume: 0.7,
    musicVolume: 0.5,
    reducedMotion: false,
    quality: 'auto',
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
  })
  expect(normalizeSettings({
    sfxVolume: Number.NaN,
    musicVolume: Number.POSITIVE_INFINITY,
    reducedMotion: true,
    quality: 'high',
  })).toEqual({
    schemaVersion: 1,
    sfxVolume: 0.7,
    musicVolume: 0.5,
    reducedMotion: true,
    quality: 'high',
  })
  expect(normalizeSettings({ quality: 'low' }).quality).toBe('low')
  expect('extra' in normalizeSettings({ extra: 1 })).toBe(false)
})

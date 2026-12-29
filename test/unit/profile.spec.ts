import { expect, it } from 'vitest'
import { AVATARS } from '~/data/avatars'
import { CALLSIGNS } from '~/data/callsigns'
import { DEFAULT_PROFILE, normalizeProfile, resolveDisplayName } from '~/utils/profile'
import type { PlayerProfile } from '~/types/persistence'

it('provides eight callsigns and eight Game Icons avatars with defaults', () => {
  expect(CALLSIGNS.map(c => c.id)).toEqual(['captain', 'gunner', 'commando', 'bob', 'ace', 'rookie', 'wrench', 'sparks'])
  expect(CALLSIGNS.map(c => c.label)).toEqual(['Captain', 'Gunner', 'Commando', 'Bob', 'Ace', 'Rookie', 'Wrench', 'Sparks'])
  expect(AVATARS.map(a => a.id)).toEqual(['bolt', 'gear', 'star', 'shield', 'antenna', 'flame', 'wrench', 'chevron'])
  for (const avatar of AVATARS) {
    expect(avatar.label.length).toBeGreaterThan(0)
    expect(avatar.color).toMatch(/^#[0-9a-f]{6}$/i)
    expect(avatar.paths.length).toBeGreaterThan(0)
    expect(avatar.paths.every(d => d.length > 0)).toBe(true)
    expect(avatar.icon).toMatch(/^game-icons:/)
  }
  expect(DEFAULT_PROFILE).toEqual({
    schemaVersion: 1,
    name: { kind: 'preset', nameId: 'captain' },
    avatar: { kind: 'preset', presetId: 'bolt' },
  })
})

it('normalises invalid, unsupported and corrupt stored profiles to presets without throwing', () => {
  const defaultProfile = structuredClone(DEFAULT_PROFILE)
  for (const raw of [undefined, null, 'oops', 123, [], {}, { name: 'captain' }, { name: { kind: 'preset', nameId: 'nope' } }]) {
    expect(normalizeProfile(raw)).toEqual(defaultProfile)
  }
  expect(normalizeProfile({
    schemaVersion: 1,
    name: { kind: 'preset', nameId: 'gunner' },
    avatar: { kind: 'preset', presetId: 'gear' },
    extra: 'ignored',
  })).toEqual({
    schemaVersion: 1,
    name: { kind: 'preset', nameId: 'gunner' },
    avatar: { kind: 'preset', presetId: 'gear' },
  })
  expect(normalizeProfile({
    schemaVersion: 1,
    name: { kind: 'custom', text: 'Maverick' },
    avatar: { kind: 'preset', presetId: 'gear' },
  })).toEqual({
    schemaVersion: 1,
    name: { kind: 'preset', nameId: 'captain' },
    avatar: { kind: 'preset', presetId: 'gear' },
  })
  expect(normalizeProfile({
    schemaVersion: 1,
    name: { kind: 'preset', nameId: 'gunner' },
    avatar: { kind: 'photo', imageId: 'camera-1' },
  })).toEqual({
    schemaVersion: 1,
    name: { kind: 'preset', nameId: 'gunner' },
    avatar: { kind: 'preset', presetId: 'bolt' },
  })
  expect(normalizeProfile({
    schemaVersion: 99,
    name: { kind: 'preset', nameId: 'ace' },
    avatar: { kind: 'preset', presetId: 'star' },
  })).toEqual(defaultProfile)
})

it('resolves display names for presets and future custom variants', () => {
  expect(resolveDisplayName(DEFAULT_PROFILE)).toBe('Captain')
  expect(resolveDisplayName({ ...DEFAULT_PROFILE, name: { kind: 'preset', nameId: 'gunner' } })).toBe('Gunner')
  expect(resolveDisplayName({ ...DEFAULT_PROFILE, name: { kind: 'preset', nameId: 'unknown' } })).toBe('Captain')
  expect(resolveDisplayName({ ...DEFAULT_PROFILE, name: { kind: 'custom', text: '  Nova  ' } })).toBe('Nova')
  expect(resolveDisplayName({ ...DEFAULT_PROFILE, name: { kind: 'custom', text: '   ' } })).toBe('Captain')
  const long: PlayerProfile = { ...DEFAULT_PROFILE, name: { kind: 'custom', text: 'x'.repeat(100) } }
  expect(resolveDisplayName(long).length).toBeLessThanOrEqual(24)
})

import { expect, it } from 'vitest'
import { gameSettingsSchema } from '~/types/settingsSchema'
import { PARTICIPANT_CONTROLS, WEAPON_IDS, PICKUP_KINDS, ENEMY_KINDS, QUALITY_LEVELS } from '~/game/types'
import { INPUT_ACTIONS, INPUT_DEVICES } from '~/game/input'
import { AUDIO_SFX_NAMES } from '~/game/audio'
import { BOSS_KINDS, BOSS_ATTACK_NAMES } from '~/game/systems/bosses'

it('derives settings values through the Zod schema', () => {
  expect(gameSettingsSchema.safeParse({
    schemaVersion: 1,
    sfxVolume: 0.5,
    musicVolume: 0.4,
    reducedMotion: false,
    quality: 'high',
  }).success).toBe(true)
  expect(gameSettingsSchema.safeParse({
    schemaVersion: 1,
    sfxVolume: 0.5,
    musicVolume: 0.4,
    reducedMotion: false,
    quality: 'high',
  }).data?.touchControls).toBe('joystick')
  expect(gameSettingsSchema.safeParse({
    schemaVersion: 1,
    sfxVolume: 2,
    musicVolume: 0.4,
    reducedMotion: false,
    quality: 'high',
  }).success).toBe(false)
})

it('keeps runtime registry lists aligned with derived unions', () => {
  expect(PARTICIPANT_CONTROLS).toEqual(['local-human', 'ai', 'remote-human'])
  expect(WEAPON_IDS).toEqual(['cannon', 'rotary', 'siege-rocket'])
  expect(PICKUP_KINDS).toEqual(['rotary', 'siege-rocket'])
  expect(ENEMY_KINDS).toEqual(['skitter', 'perch', 'mini-boss', 'boss'])
  expect(QUALITY_LEVELS).toEqual(['high', 'low'])
  expect(INPUT_ACTIONS).toEqual(['forward', 'reverse', 'left', 'right', 'fire', 'pause'])
  expect(INPUT_DEVICES).toEqual(['keyboard', 'touch', 'gamepad'])
  expect(AUDIO_SFX_NAMES).toEqual(['ui-click', 'lock-on', 'phase-start', 'phase-clear'])
  expect(BOSS_KINDS).toEqual(['mini-boss', 'boss'])
  expect(BOSS_ATTACK_NAMES).toEqual(['sweep', 'rubble', 'stomp', 'slam', 'barrage', 'crane-sweep'])
})

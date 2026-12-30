export type NameSelection =
  | { kind: 'preset'; nameId: string }
  | { kind: 'custom'; text: string }

export type AvatarSelection =
  | { kind: 'preset'; presetId: string }
  | { kind: 'photo'; imageId: string }

export type PlayerProfile = {
  schemaVersion: 1
  name: NameSelection
  avatar: AvatarSelection
}

import { z } from 'zod'

export const gameSettingsSchema = z.object({
  schemaVersion: z.literal(1),
  sfxVolume: z.number().finite().min(0).max(1),
  musicVolume: z.number().finite().min(0).max(1),
  reducedMotion: z.boolean(),
  quality: z.enum(['auto', 'high', 'low']),
})

export type GameSettings = z.infer<typeof gameSettingsSchema>

export const STORAGE_KEYS = {
  profile: 'tank-game:v1:profile',
  settings: 'tank-game:v1:settings',
  scores: 'tank-game:v1:scores',
} as const

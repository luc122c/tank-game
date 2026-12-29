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

export type GameSettings = {
  schemaVersion: 1
  sfxVolume: number
  musicVolume: number
  reducedMotion: boolean
  quality: 'auto' | 'high' | 'low'
}

export const STORAGE_KEYS = {
  profile: 'tank-game:v1:profile',
  settings: 'tank-game:v1:settings',
  scores: 'tank-game:v1:scores',
} as const

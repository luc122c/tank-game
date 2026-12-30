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

export const STORAGE_KEYS = {
  profile: 'tank-game:v1:profile',
  settings: 'tank-game:v1:settings',
  scores: 'tank-game:v1:scores',
} as const

export type AvatarPreset = {
  id: string
  label: string
  color: string
  paths: string[]
}

export const AVATARS: AvatarPreset[] = [
  {
    id: 'bolt',
    label: 'Bolt',
    color: '#2fd4c4',
    paths: ['M36 4 L14 36 H30 L26 60 L50 26 H34 Z'],
  },
  {
    id: 'gear',
    label: 'Gear',
    color: '#9bd4f5',
    paths: ['M28 4 H36 L38 12 L45 15 L52 10 L58 16 L53 23 L56 30 L62 34 V40 L54 43 L51 50 L56 58 L50 60 L43 54 L36 57 L34 62 H26 L24 54 L17 51 L10 58 L4 52 L9 45 L6 38 L2 34 V28 L6 25 L10 18 L4 10 L10 4 L17 10 L24 7 Z'],
  },
  {
    id: 'star',
    label: 'Star',
    color: '#ffd166',
    paths: ['M32 4 L40 24 L62 24 L44 37 L51 58 L32 45 L13 58 L20 37 L2 24 L24 24 Z'],
  },
  {
    id: 'shield',
    label: 'Shield',
    color: '#9be38f',
    paths: ['M32 4 L56 12 V30 C56 44 46 54 32 60 C18 54 8 44 8 30 V12 Z'],
  },
  {
    id: 'antenna',
    label: 'Antenna',
    color: '#f59ad8',
    paths: ['M28 6 H36 V20 H50 V28 H36 V40 H52 V48 H36 V60 H28 V48 H12 V40 H28 V28 H14 V20 H28 Z'],
  },
  {
    id: 'flame',
    label: 'Flame',
    color: '#ff7a5c',
    paths: ['M32 4 C40 16 52 24 48 40 C46 52 40 60 32 60 C24 60 16 54 16 42 C16 34 22 28 26 22 C28 28 32 30 34 24 C36 18 34 10 32 4 Z'],
  },
  {
    id: 'wrench',
    label: 'Wrench',
    color: '#c7b3ff',
    paths: ['M44 6 C36 6 30 12 30 20 C30 22 30 24 31 26 L10 47 L8 56 L17 54 L38 33 C40 34 42 34 44 34 C52 34 58 28 58 20 L50 26 L44 20 L50 12 C48 8 46 6 44 6 Z'],
  },
  {
    id: 'chevron',
    label: 'Chevron',
    color: '#7ef0c0',
    paths: ['M8 12 L32 36 L56 12 L56 28 L32 52 L8 28 Z'],
  },
]

export const DEFAULT_AVATAR_ID = 'bolt'

export function isAvatarPresetId(value: unknown): value is string {
  return typeof value === 'string' && AVATARS.some((avatar) => avatar.id === value)
}

export function getAvatarPreset(id: string | undefined): AvatarPreset {
  return AVATARS.find((avatar) => avatar.id === id)
    ?? AVATARS.find((avatar) => avatar.id === DEFAULT_AVATAR_ID)!
}

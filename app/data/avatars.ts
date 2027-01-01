export type AvatarPreset = {
  id: string
  label: string
  color: string
  icon: string
}

// Game Icons collected through the Iconify data package for Nuxt Icon.
export const AVATARS: AvatarPreset[] = [
  { id: 'bolt', label: 'Bolt', color: '#ff8008', icon: 'game-icons:power-lightning' },
  { id: 'gear', label: 'Gear', color: '#9bd4f5', icon: 'game-icons:cog' },
  { id: 'star', label: 'Star', color: '#ffd166', icon: 'game-icons:round-star' },
  { id: 'shield', label: 'Shield', color: '#9be38f', icon: 'game-icons:shield' },
  { id: 'antenna', label: 'Antenna', color: '#f59ad8', icon: 'game-icons:robot-antennas' },
  { id: 'flame', label: 'Flame', color: '#ff7a5c', icon: 'game-icons:flame' },
  { id: 'wrench', label: 'Wrench', color: '#c7b3ff', icon: 'game-icons:wrench' },
  { id: 'chevron', label: 'Chevron', color: '#7ef0c0', icon: 'game-icons:upgrade' },
]

export const DEFAULT_AVATAR_ID = 'bolt'

export function isAvatarPresetId(value: unknown): value is string {
  return typeof value === 'string' && AVATARS.some((avatar) => avatar.id === value)
}

export function getAvatarPreset(id: string | undefined): AvatarPreset {
  return AVATARS.find((avatar) => avatar.id === id)
    ?? AVATARS.find((avatar) => avatar.id === DEFAULT_AVATAR_ID)!
}

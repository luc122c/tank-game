import { z } from 'zod'

export const gameSettingsSchema = z.object({
  schemaVersion: z.literal(1),
  sfxVolume: z.number().finite().min(0).max(1),
  musicVolume: z.number().finite().min(0).max(1),
  reducedMotion: z.boolean(),
  quality: z.enum(['auto', 'high', 'low']),
  touchControls: z.enum(['buttons', 'joystick']).default('joystick'),
})

export type GameSettings = z.infer<typeof gameSettingsSchema>

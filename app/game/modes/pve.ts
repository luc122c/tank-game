import type { GameModeDefinition, Participant } from '../types'

export const PVE_MODE: GameModeDefinition = {
  id: 'pve',
  kind: 'pve',
  displayName: 'PvE',
  participants: { min: 1, max: 4, aiFill: true, teams: false, allowedControls: ['local-human', 'ai'] },
  friendlyFire: false,
  winCondition: 'complete-level',
  scoring: 'pve',
  phases: 'level-default',
}

export function createSquadParticipants(): Participant[] {
  return [
    { id: 'p0', slot: 0, control: 'local-human', teamId: 'squad' },
    { id: 'p1', slot: 1, control: 'ai', displayName: 'Alpha', teamId: 'squad' },
    { id: 'p2', slot: 2, control: 'ai', displayName: 'Bravo', teamId: 'squad' },
    { id: 'p3', slot: 3, control: 'ai', displayName: 'Charlie', teamId: 'squad' },
  ]
}

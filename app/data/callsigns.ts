export type Callsign = { id: string; label: string }

export const CALLSIGNS: Callsign[] = [
  { id: 'captain', label: 'Captain' },
  { id: 'gunner', label: 'Gunner' },
  { id: 'commando', label: 'Commando' },
  { id: 'bob', label: 'Bob' },
  { id: 'ace', label: 'Ace' },
  { id: 'rookie', label: 'Rookie' },
  { id: 'wrench', label: 'Wrench' },
  { id: 'sparks', label: 'Sparks' },
]

export const DEFAULT_CALLSIGN_ID = 'captain'

export function isCallsignId(value: unknown): value is string {
  return typeof value === 'string' && CALLSIGNS.some((callsign) => callsign.id === value)
}

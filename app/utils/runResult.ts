import { DEFAULT_AVATAR_ID, isAvatarPresetId } from '~/data/avatars'
import { SIM_HZ } from '~/game/config'
import { CITY_LEVEL } from '~/game/levels/city'
import { PVE_MODE } from '~/game/modes/pve'
import type { RunSummary } from '~/game/types'
import { RULES_VERSION } from '~/game/storage/scoreBook'
import type { RunResult } from '~/game/storage/scoreBook'
import { resolveDisplayName } from '~/utils/profile'
import type { AvatarSelection, PlayerProfile } from '~/types/persistence'

function createRunId(now: Date): string {
  const cryptoApi = globalThis.crypto as Crypto | undefined
  if (typeof cryptoApi?.randomUUID === 'function') return cryptoApi.randomUUID()
  return `run-${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function presetAvatarFor(profile: PlayerProfile): AvatarSelection {
  if (profile.avatar.kind === 'preset' && isAvatarPresetId(profile.avatar.presetId)) {
    return profile.avatar
  }
  return { kind: 'preset', presetId: DEFAULT_AVATAR_ID }
}

export function buildRunResult(
  summary: RunSummary,
  profile: PlayerProfile,
  opts: { levelId?: string; mode?: string; now?: Date; id?: string } = {},
): RunResult {
  const now = opts.now ?? new Date()
  return {
    id: opts.id ?? createRunId(now),
    levelId: opts.levelId ?? CITY_LEVEL.id,
    mode: opts.mode ?? PVE_MODE.id,
    rulesVersion: RULES_VERSION,
    outcome: summary.outcome,
    score: summary.score,
    phaseReached: summary.phaseId,
    kills: summary.kills,
    durationMs: Math.round(summary.durationTicks * (1000 / SIM_HZ)),
    deaths: summary.deaths,
    allyDeaths: summary.allyDeaths ?? 0,
    createdAt: now.toISOString(),
    alias: resolveDisplayName(profile),
    avatar: presetAvatarFor(profile),
  }
}

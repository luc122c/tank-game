import type { RunSummary, QualityLevel } from '~/game/types'
import type { PlayerProfile } from '~/types/persistence'
import type { RunResult } from '~/game/storage/scoreBook'
import { buildRunResult } from '~/utils/runResult'

export function summaryToRunResult(
  summary: RunSummary,
  profile: PlayerProfile,
  levelId = 'city',
  mode = 'pve',
  rulesVersion?: string,
  now?: Date,
  id?: string,
): RunResult {
  const result = buildRunResult(summary, profile, { levelId, mode, now, id })
  return rulesVersion ? { ...result, rulesVersion } : result
}

export function resolveQuality(setting: 'auto' | 'high' | 'low', coarsePointer: boolean): QualityLevel {
  return setting === 'auto' ? (coarsePointer ? 'low' : 'high') : setting
}

export function isForcedWebGL(query: Record<string, unknown>): boolean {
  return query.renderer === 'webgl'
}

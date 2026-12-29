import { DEFAULT_AVATAR_ID, isAvatarPresetId } from '../../data/avatars'
import type { AvatarSelection } from '../../types/persistence'

export type RunResult = {
  id: string
  levelId: string
  mode: string
  rulesVersion: string
  outcome: 'win' | 'run-over'
  score: number
  phaseReached: string
  kills: number
  durationMs: number
  deaths: number
  allyDeaths: number
  createdAt: string
  alias: string
  avatar: AvatarSelection
}

export type ScoreBook = { schemaVersion: 1; results: RunResult[] }

export const RULES_VERSION = '1'
export const MAX_BOOK_RESULTS = 50

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function finiteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function normalizeAvatar(raw: unknown): AvatarSelection {
  if (isRecord(raw) && raw.kind === 'preset' && isAvatarPresetId(raw.presetId)) {
    return { kind: 'preset', presetId: raw.presetId }
  }
  return { kind: 'preset', presetId: DEFAULT_AVATAR_ID }
}

function normalizeRunResult(raw: unknown): RunResult | null {
  if (!isRecord(raw)) return null
  if (raw.outcome !== 'win' && raw.outcome !== 'run-over') return null
  const textFields = ['id', 'levelId', 'mode', 'rulesVersion', 'phaseReached', 'createdAt', 'alias'] as const
  if (!textFields.every((field) => typeof raw[field] === 'string' && (raw[field] as string).length > 0)) return null
  const numericFields = ['score', 'kills', 'durationMs', 'deaths'] as const
  if (!numericFields.every((field) => finiteNumber(raw[field]) && (raw[field] as number) >= 0)) return null
  const allyDeaths = finiteNumber(raw.allyDeaths) && raw.allyDeaths >= 0 ? raw.allyDeaths : 0
  return {
    id: raw.id as string,
    levelId: raw.levelId as string,
    mode: raw.mode as string,
    rulesVersion: raw.rulesVersion as string,
    outcome: raw.outcome,
    score: raw.score as number,
    phaseReached: raw.phaseReached as string,
    kills: raw.kills as number,
    durationMs: raw.durationMs as number,
    deaths: raw.deaths as number,
    allyDeaths,
    createdAt: raw.createdAt as string,
    alias: raw.alias as string,
    avatar: normalizeAvatar(raw.avatar),
  }
}

export function emptyScoreBook(): ScoreBook {
  return { schemaVersion: 1, results: [] }
}

export function compareRunResults(a: RunResult, b: RunResult): number {
  if (b.score !== a.score) return b.score - a.score
  if (a.durationMs !== b.durationMs) return a.durationMs - b.durationMs
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1
  if (a.id !== b.id) return a.id < b.id ? -1 : 1
  return 0
}

export function parseScoreBook(raw: unknown): ScoreBook {
  if (!isRecord(raw) || raw.schemaVersion !== 1 || !Array.isArray(raw.results)) {
    return emptyScoreBook()
  }
  const results = raw.results
    .map(normalizeRunResult)
    .filter((result): result is RunResult => result !== null)
    .sort(compareRunResults)
    .slice(0, MAX_BOOK_RESULTS)
  return { schemaVersion: 1, results }
}

export function listTop(book: ScoreBook, levelId: string, rulesVersion: string, limit = 10): RunResult[] {
  const safeLimit = Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : 10
  return book.results
    .filter((result) => result.levelId === levelId && result.rulesVersion === rulesVersion)
    .sort(compareRunResults)
    .slice(0, safeLimit)
}

export function getBest(book: ScoreBook, levelId: string, rulesVersion: string): RunResult | null {
  return listTop(book, levelId, rulesVersion, 1)[0] ?? null
}

export function recordRun(
  book: ScoreBook,
  result: RunResult,
): { book: ScoreBook; personalBest: boolean; rank: number } {
  const previousBest = getBest(book, result.levelId, result.rulesVersion)
  const personalBest = previousBest === null || result.score > previousBest.score
  const sorted = [...book.results, result].sort(compareRunResults)
  const sameSeries = sorted.filter(
    (candidate) => candidate.levelId === result.levelId && candidate.rulesVersion === result.rulesVersion,
  )
  const rank = sameSeries.findIndex((candidate) => candidate === result || candidate.id === result.id) + 1
  return {
    book: { schemaVersion: 1, results: sorted.slice(0, MAX_BOOK_RESULTS) },
    personalBest,
    rank,
  }
}

import { expect, it } from 'vitest'
import {
  emptyScoreBook,
  getBest,
  listTop,
  parseScoreBook,
  recordRun,
} from '~/game/storage/scoreBook'
import type { RunResult, ScoreBook } from '~/game/storage/scoreBook'

function makeRun(overrides: Partial<RunResult> = {}): RunResult {
  return {
    id: 'run-1',
    levelId: 'city',
    mode: 'pve',
    rulesVersion: '1',
    outcome: 'run-over',
    score: 100,
    phaseReached: 'swarm',
    kills: 10,
    durationMs: 60_000,
    deaths: 1,
    allyDeaths: 0,
    createdAt: '2026-12-29T00:00:00.000Z',
    alias: 'Captain',
    avatar: { kind: 'preset', presetId: 'bolt' },
    ...overrides,
  }
}

function withRuns(runs: RunResult[]): ScoreBook {
  let book = emptyScoreBook()
  for (const run of runs) book = recordRun(book, run).book
  return book
}

it('sorts by score, duration, createdAt and id and keeps the top 10 for a level/ruleset', () => {
  const book = withRuns([
    makeRun({ id: 'low', score: 50 }),
    makeRun({ id: 'slow', score: 100, durationMs: 90_000 }),
    makeRun({ id: 'fast', score: 100, durationMs: 60_000 }),
    makeRun({ id: 'later', score: 100, durationMs: 60_000, createdAt: '2026-12-29T01:00:00.000Z' }),
    makeRun({ id: 'earlier-b', score: 100, durationMs: 60_000, createdAt: '2026-12-29T00:30:00.000Z' }),
    makeRun({ id: 'earlier-a', score: 100, durationMs: 60_000, createdAt: '2026-12-29T00:30:00.000Z' }),
    makeRun({ id: 'other-level', levelId: 'ruins', score: 999 }),
    makeRun({ id: 'other-rules', rulesVersion: '2', score: 999 }),
    ...Array.from({ length: 8 }, (_, index) => makeRun({ id: `extra-${index}`, score: 20 + index })),
  ])

  const top = listTop(book, 'city', '1')
  expect(top).toHaveLength(10)
  expect(top.slice(0, 6).map(run => run.id)).toEqual(['fast', 'earlier-a', 'earlier-b', 'later', 'slow', 'low'])
  expect(top.some(run => run.id === 'other-level' || run.id === 'other-rules')).toBe(false)
  expect(listTop(book, 'city', '1', 2).map(run => run.id)).toEqual(['fast', 'earlier-a'])
  expect(getBest(book, 'city', '1')?.score).toBe(100)
  expect(getBest(book, 'city', '2')?.id).toBe('other-rules')
  expect(getBest(emptyScoreBook(), 'city', '1')).toBeNull()
})

it('caps the stored book at 50 results, keeping the highest scores', () => {
  const book = withRuns(Array.from({ length: 55 }, (_, index) => makeRun({ id: `run-${index}`, score: index })))
  expect(book.results).toHaveLength(50)
  expect(book.results[0].score).toBe(54)
  expect(book.results.at(-1)?.score).toBe(5)
  const top = listTop(book, 'city', '1')
  expect(top[0].score).toBe(54)
  expect(top).toHaveLength(10)
})

it('reports personal best only for a strictly better score and returns the 1-based rank', () => {
  const first = recordRun(emptyScoreBook(), makeRun({ id: 'one', score: 100 }))
  expect(first.personalBest).toBe(true)
  expect(first.rank).toBe(1)

  const tie = recordRun(first.book, makeRun({ id: 'two', score: 100, durationMs: 50_000 }))
  expect(tie.personalBest).toBe(false)
  expect(tie.rank).toBe(1)

  const lower = recordRun(first.book, makeRun({ id: 'three', score: 80 }))
  expect(lower.personalBest).toBe(false)
  expect(lower.rank).toBe(2)

  const better = recordRun(first.book, makeRun({ id: 'four', score: 150 }))
  expect(better.personalBest).toBe(true)
  expect(better.rank).toBe(1)

  const otherLevel = recordRun(first.book, makeRun({ id: 'five', levelId: 'ruins', score: 999 }))
  expect(otherLevel.personalBest).toBe(true)
})

it('parses valid books and safely falls back on corrupt or old data', () => {
  const valid = makeRun({ id: 'valid' })
  expect(parseScoreBook({ schemaVersion: 1, results: [valid] }).results).toEqual([valid])
  expect(parseScoreBook(null)).toEqual(emptyScoreBook())
  expect(parseScoreBook('oops')).toEqual(emptyScoreBook())
  expect(parseScoreBook({ schemaVersion: 0, results: [valid] })).toEqual(emptyScoreBook())
  expect(parseScoreBook({ schemaVersion: 1, results: 'nope' })).toEqual(emptyScoreBook())
  expect(parseScoreBook({ schemaVersion: 1, results: [valid, { id: 'broken' }, null] }).results).toEqual([valid])
  expect(parseScoreBook({ schemaVersion: 1, results: [{ ...valid, id: 'photo', avatar: { kind: 'photo', imageId: 'x' } }] }).results[0].avatar)
    .toEqual({ kind: 'preset', presetId: 'bolt' })
  expect(emptyScoreBook()).toEqual({ schemaVersion: 1, results: [] })
  expect(makeRun().id).toBe('run-1')
})

import type { RunResult } from './scoreBook'

export interface ScoreRepository {
  getBest(levelId: string): Promise<RunResult | null>
  listRecent(levelId: string, limit?: number): Promise<RunResult[]>
  save(result: RunResult): Promise<{ personalBest: boolean; rank: number }>
}

import { computed } from 'vue'
import type { ComputedRef } from 'vue'
import { useLocalStorage } from '@vueuse/core'
import {
  RULES_VERSION,
  emptyScoreBook,
  getBest,
  listTop,
  parseScoreBook,
  recordRun,
} from '~/game/storage/scoreBook'
import type { RunResult, ScoreBook } from '~/game/storage/scoreBook'
import { STORAGE_KEYS } from '~/types/persistence'
import { safeJsonSerializer } from '~/utils/storage'

export function useScores() {
  const stored = useLocalStorage<ScoreBook>(STORAGE_KEYS.scores, () => emptyScoreBook(), {
    flush: 'sync',
    serializer: safeJsonSerializer,
  })
  const book = computed<ScoreBook>(() => parseScoreBook(stored.value))
  const topCache = new Map<string, ComputedRef<RunResult[]>>()
  const bestCache = new Map<string, ComputedRef<RunResult | null>>()

  function top(levelId: string): ComputedRef<RunResult[]> {
    let view = topCache.get(levelId)
    if (!view) {
      view = computed(() => listTop(book.value, levelId, RULES_VERSION, 10))
      topCache.set(levelId, view)
    }
    return view
  }

  function best(levelId: string): ComputedRef<RunResult | null> {
    let view = bestCache.get(levelId)
    if (!view) {
      view = computed(() => getBest(book.value, levelId, RULES_VERSION))
      bestCache.set(levelId, view)
    }
    return view
  }

  async function save(result: RunResult): Promise<{ personalBest: boolean; rank: number }> {
    const outcome = recordRun(book.value, result)
    stored.value = outcome.book
    return { personalBest: outcome.personalBest, rank: outcome.rank }
  }

  function reset() {
    stored.value = emptyScoreBook()
  }

  return { top, best, save, reset }
}

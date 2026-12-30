export type AnalyticsEventName =
  | 'run_started'
  | 'phase_reached'
  | 'run_ended'
  | 'game_load_failed'
  | 'how_to_play_opened'
  | 'credits_viewed'

export type AnalyticsProps = {
  quality?: 'high' | 'low'
  phaseId?: string
  phaseIndex?: number
  outcome?: 'win' | 'run-over'
}

export type UmamiTracker = {
  track(event: string, data?: Record<string, unknown>): void
}

const ALLOWED_PROPS: Record<AnalyticsEventName, (keyof AnalyticsProps)[]> = {
  run_started: ['quality'],
  phase_reached: ['phaseId', 'phaseIndex', 'quality'],
  run_ended: ['outcome', 'phaseId', 'quality'],
  game_load_failed: ['quality'],
  how_to_play_opened: [],
  credits_viewed: [],
}

const MAX_STRING_LENGTH = 64

function sanitizeValue(key: keyof AnalyticsProps, value: unknown): unknown {
  if (key === 'quality') return value === 'high' || value === 'low' ? value : undefined
  if (key === 'outcome') return value === 'win' || value === 'run-over' ? value : undefined
  if (key === 'phaseIndex') {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : undefined
  }
  if (key === 'phaseId') {
    if (typeof value !== 'string') return undefined
    const trimmed = value.trim()
    return trimmed ? trimmed.slice(0, MAX_STRING_LENGTH) : undefined
  }
  return undefined
}

export function createAnalytics(opts: { enabled: boolean; tracker?: UmamiTracker | null }): {
  track(event: AnalyticsEventName, props?: AnalyticsProps): void
} {
  return {
    track(event: AnalyticsEventName, props: AnalyticsProps = {}): void {
      if (!opts.enabled || !opts.tracker) return
      try {
        const allowed = ALLOWED_PROPS[event]
        if (!allowed) return
        const data: Record<string, unknown> = {}
        for (const key of allowed) {
          const value = sanitizeValue(key, (props as Record<string, unknown>)[key])
          if (value !== undefined) data[key] = value
        }
        if (Object.keys(data).length > 0) opts.tracker.track(event, data)
        else opts.tracker.track(event)
      } catch {
        // Analytics must never break gameplay.
      }
    },
  }
}

export function useAnalytics(): { track(event: AnalyticsEventName, props?: AnalyticsProps): void } {
  return {
    track(event: AnalyticsEventName, props?: AnalyticsProps): void {
      if (import.meta.dev) return
      try {
        const config = typeof useRuntimeConfig === 'function' ? useRuntimeConfig() : null
        const publicConfig = (config?.public ?? {}) as Record<string, unknown>
        const scriptUrl = typeof publicConfig.umamiScriptUrl === 'string' ? publicConfig.umamiScriptUrl : ''
        const websiteId = typeof publicConfig.umamiWebsiteId === 'string' ? publicConfig.umamiWebsiteId : ''
        if (!scriptUrl || !websiteId) return
        const tracker = typeof window !== 'undefined'
          ? (window as unknown as { umami?: UmamiTracker }).umami
          : undefined
        if (!tracker || typeof tracker.track !== 'function') return
        createAnalytics({ enabled: true, tracker }).track(event, props)
      } catch {
        // No-op when runtime config or the tracker is unavailable.
      }
    },
  }
}

import * as Sentry from '@sentry/vue'
import type { App } from 'vue'

const AREA_PATTERN = /^[a-z0-9-]{1,32}$/
const MAX_META_LENGTH = 80

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function sanitizeArea(value: unknown): string | undefined {
  return typeof value === 'string' && AREA_PATTERN.test(value) ? value : undefined
}

function safeMeta(value: unknown): string | number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined
  if (typeof value !== 'string') return undefined
  if (value.length === 0 || value.length > MAX_META_LENGTH) return undefined
  if (/[\s?]/.test(value) || /https?:\/\//i.test(value)) return undefined
  return value
}

export function scrubSentryEvent<T extends Record<string, unknown>>(event: T): Record<string, unknown> | null {
  if (!isRecord(event)) return null
  const exception = event.exception
  if (!isRecord(exception) || !Array.isArray(exception.values) || exception.values.length === 0) return null

  const result: Record<string, unknown> = {}
  for (const key of ['event_id', 'timestamp', 'platform', 'level', 'release', 'environment'] as const) {
    const value = safeMeta(event[key])
    if (value !== undefined) result[key] = value
  }
  result.exception = exception

  const tags = isRecord(event.tags) ? event.tags : null
  const area = tags ? sanitizeArea(tags.area) : undefined
  if (area) result.tags = { area }
  return result
}

export function initErrorTracking(app: App, opts: { dsn?: string; environment?: string; release?: string }): boolean {
  const dsn = typeof opts.dsn === 'string' ? opts.dsn.trim() : ''
  if (!dsn) return false
  try {
    const options: Record<string, unknown> = {
      app,
      dsn,
      environment: opts.environment || undefined,
      release: opts.release || undefined,
      // Sentry v11 replaced the old sendDefaultPii boolean with granular dataCollection controls.
      // Keep sendDefaultPii:false for older-compatible SDK builds and disable each PII source explicitly.
      sendDefaultPii: false,
      dataCollection: {
        userInfo: false,
        cookies: false,
        httpHeaders: false,
        httpBodies: [],
        urlQueryParams: false,
        graphQL: { document: false, variables: false },
        genAI: { inputs: false, outputs: false },
      },
      tracesSampleRate: 0,
      replaysSessionSampleRate: 0,
      replaysOnErrorSampleRate: 0,
      maxBreadcrumbs: 0,
      autoSessionTracking: false,
      beforeSend: (event: unknown) => scrubSentryEvent(event as Record<string, unknown>),
    }
    Sentry.init(options as never)
    return true
  } catch {
    return false
  }
}

export function reportError(error: unknown, context: { area: string }): string | null {
  try {
    const area = sanitizeArea(context?.area) ?? 'unknown'
    const eventId = Sentry.captureException(error, { tags: { area } })
    return typeof eventId === 'string' && eventId ? eventId : null
  } catch {
    return null
  }
}

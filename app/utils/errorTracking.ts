export type UmamiErrorTracker = {
  captureException?: (error: unknown, options?: { tags?: Record<string, string> }) => unknown
}

const AREA_PATTERN = /^[a-z0-9-]{1,32}$/

function sanitizeArea(value: unknown): string | undefined {
  return typeof value === 'string' && AREA_PATTERN.test(value) ? value : undefined
}

/**
 * Umami `data-before-send` handler for error tracking.
 *
 * Kept self-contained (no references to module scope) so the function can be
 * stringified into the inline head script that defines `window.umamiBeforeSend`
 * before the deferred Umami tracker loads.
 */
export function scrubUmamiPayload(type: string, payload: unknown): Record<string, unknown> | false {
  const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value)
  if (!isRecord(payload)) return false
  // Non-error tracker traffic (pageviews and allowlisted custom events) is unchanged.
  if (type !== 'error') return payload

  const clean = (value: unknown, max: number): string | undefined => {
    if (typeof value !== 'string') return undefined
    let text = value.slice(0, max)
    text = text
      .replace(/https?:\/\/[^\s)"']+/g, (url) => {
        const location = url.match(/:\d+:\d+$/)?.[0] ?? ''
        const base = url.replace(/:\d+:\d+$/, '').replace(/[?#].*$/, '')
        return base + location
      })
      .replace(/(?:[?&](?:alias|token|key|secret|password|email|cookie|code)=)[^\s&)]*/gi, '')
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted-email]')
      .replace(/\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/g, '[redacted-auth]')
    return text.slice(0, max)
  }
  const optionalString = (key: string, max: number): string | undefined => clean(payload[key], max)
  const safeNumber = (key: string): number | undefined => {
    const value = payload[key]
    return typeof value === 'number' && Number.isFinite(value) ? value : undefined
  }
  const safeBoolean = (key: string): boolean | undefined => {
    const value = payload[key]
    return typeof value === 'boolean' ? value : undefined
  }

  const result: Record<string, unknown> = {}
  const version = safeNumber('version')
  if (version !== undefined) result.version = version
  for (const [key, max] of [
    ['website', 80],
    ['eventId', 80],
    ['name', 80],
    ['release', 80],
    ['environment', 40],
    ['language', 40],
    ['screen', 40],
  ] as const) {
    const value = optionalString(key, max)
    if (value !== undefined && value.length > 0) result[key] = value
  }
  const timestamp = safeNumber('timestamp')
  if (timestamp !== undefined) result.timestamp = timestamp
  const handled = safeBoolean('handled')
  if (handled !== undefined) result.handled = handled

  const message = optionalString('message', 1000)
  if (message !== undefined) result.message = message
  const stack = optionalString('stack', 4000)
  if (stack !== undefined) result.stack = stack
  const url = optionalString('url', 240)?.split(/[?#]/)[0]
  if (url !== undefined) result.url = url

  // Umami uses these internal visit/session values to group occurrences; they contain no profile data.
  for (const [key, max] of [['id', 120], ['salt', 120]] as const) {
    const value = optionalString(key, max)
    if (value !== undefined && value.length > 0) result[key] = value
  }
  const tags = isRecord(payload.tags) ? payload.tags : null
  const area = tags ? clean(tags.area, 32) : undefined
  if (area && /^[a-z0-9-]{1,32}$/.test(area)) result.tags = { area }
  return result
}

export function reportError(error: unknown, context: { area: string }): void {
  try {
    if (typeof window === 'undefined') return
    const area = sanitizeArea(context?.area) ?? 'unknown'
    const tracker = (window as unknown as { umami?: UmamiErrorTracker }).umami
    if (!tracker || typeof tracker.captureException !== 'function') return
    tracker.captureException(error, { tags: { area } })
  } catch {
    // Error reporting must never break or mask the game error.
  }
}

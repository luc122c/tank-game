import { beforeEach, expect, it, vi } from 'vitest'

vi.mock('@sentry/vue', () => ({
  init: vi.fn(),
  captureException: vi.fn(),
}))

import * as Sentry from '@sentry/vue'
import { initErrorTracking, reportError, scrubSentryEvent } from '~/utils/errorTracking'

const initMock = vi.mocked(Sentry.init)
const captureMock = vi.mocked(Sentry.captureException)

beforeEach(() => {
  vi.clearAllMocks()
})

it('does not initialise Sentry without a DSN', () => {
  expect(initErrorTracking({} as never, {})).toBe(false)
  expect(initErrorTracking({} as never, { dsn: '   ' })).toBe(false)
  expect(initMock).not.toHaveBeenCalled()
})

it('initialises Sentry with PII off, zero tracing/replays, no breadcrumbs/sessions and the scrubber', () => {
  const app = {} as never
  const ok = initErrorTracking(app, { dsn: 'https://key@errors.example/1', environment: 'production', release: 'abc123' })
  expect(ok).toBe(true)
  expect(initMock).toHaveBeenCalledTimes(1)
  const options = initMock.mock.calls[0]![0] as Record<string, unknown>
  expect(options).toMatchObject({
    app,
    dsn: 'https://key@errors.example/1',
    environment: 'production',
    release: 'abc123',
    sendDefaultPii: false,
    tracesSampleRate: 0,
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
    maxBreadcrumbs: 0,
    autoSessionTracking: false,
  })
  expect(typeof options.beforeSend).toBe('function')
  expect(options.dataCollection).toMatchObject({
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
  })

  initMock.mockImplementationOnce(() => {
    throw new Error('sentry offline')
  })
  expect(initErrorTracking(app, { dsn: 'https://key@errors.example/1' })).toBe(false)
})

it('scrubs synthetic events down to the allowlist and drops PII/URLs/query/unknown tags', () => {
  const scrubbed = scrubSentryEvent({
    event_id: 'evt_1',
    timestamp: 1767000000,
    platform: 'javascript',
    level: 'error',
    release: 'abc123',
    environment: 'production',
    exception: { values: [{ type: 'Error', value: 'Boom', stacktrace: { frames: [] } }] },
    user: { id: 'u1', email: 'person@example.com', username: 'Captain' },
    request: { url: 'https://game.example/play?alias=Captain&token=secret', headers: { cookie: 'a=b' } },
    breadcrumbs: [{ message: 'clicked', category: 'ui', data: { alias: 'Captain' } }],
    extra: { alias: 'Captain', avatar: 'gear', score: 1234, email: 'person@example.com' },
    contexts: { trace: { trace_id: 'abc' } },
    tags: { area: 'game-load', alias: 'Captain', email: 'person@example.com' },
    alias: 'Captain',
    avatar: { kind: 'preset', presetId: 'gear' },
    score: 1234,
    query: '?alias=Captain',
  })
  expect(scrubbed).toEqual({
    event_id: 'evt_1',
    timestamp: 1767000000,
    platform: 'javascript',
    level: 'error',
    release: 'abc123',
    environment: 'production',
    exception: { values: [{ type: 'Error', value: 'Boom', stacktrace: { frames: [] } }] },
    tags: { area: 'game-load' },
  })
  const serialized = JSON.stringify(scrubbed)
  for (const forbidden of ['Captain', 'person@example.com', 'gear', '1234', 'https://', 'alias=', 'token', 'trace_id', 'cookie']) {
    expect(serialized).not.toContain(forbidden)
  }

  expect(scrubSentryEvent({ event_id: 'evt_no_exception', tags: { area: 'game-load' } })).toBeNull()
  expect(scrubSentryEvent({ event_id: 'evt_empty_exception', exception: { values: [] } })).toBeNull()

  const invalidMeta = scrubSentryEvent({
    event_id: 'evt_2',
    release: 'https://evil.example/?alias=Captain',
    exception: { values: [{ type: 'Error', value: 'x' }] },
    tags: { area: 'Bad Area!', alias: 'Captain' },
  })
  expect(invalidMeta).toEqual({ event_id: 'evt_2', exception: { values: [{ type: 'Error', value: 'x' }] } })
})

it('reportError captures with a sanitized area tag and swallows failures', () => {
  captureMock.mockReturnValue('evt_123' as never)
  expect(reportError(new Error('boom'), { area: 'game-load' })).toBe('evt_123')
  expect(captureMock).toHaveBeenCalledTimes(1)
  expect(captureMock.mock.calls[0]![1]).toEqual({ tags: { area: 'game-load' } })

  captureMock.mockReturnValue(undefined as never)
  expect(reportError(new Error('boom'), { area: 'game-load' })).toBeNull()

  captureMock.mockReturnValue('evt_safe' as never)
  expect(reportError(new Error('boom'), { area: 'Game Load!! <script>' })).toBe('evt_safe')
  expect(captureMock.mock.calls[2]![1]).toEqual({ tags: { area: 'unknown' } })

  captureMock.mockImplementationOnce(() => {
    throw new Error('transport down')
  })
  expect(reportError(new Error('boom'), { area: 'game-load' })).toBeNull()
})

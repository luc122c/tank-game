import { afterEach, expect, it, vi } from 'vitest'
import { reportError, scrubUmamiPayload } from '~/utils/errorTracking'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('leaves non-error Umami payloads unchanged', () => {
  const payload = { type: 'event', event: 'run_started' }
  expect(scrubUmamiPayload('pageview', payload)).toBe(payload)
  expect(scrubUmamiPayload('event', payload)).toBe(payload)
  expect(scrubUmamiPayload('error', 'not-an-object')).toBe(false)
  expect(scrubUmamiPayload('error', null)).toBe(false)
})

it('scrubs error payloads to allowlisted fields without PII or URL query data', () => {
  const scrubbed = scrubUmamiPayload('error', {
    version: 1,
    website: 'website-id',
    eventId: 'evt_1',
    timestamp: 1767000000,
    name: 'Error',
    message: 'Boom for person@example.com at https://game.example/play?alias=Captain&token=secret Bearer abc.def',
    stack: 'Error: Boom\n    at https://game.example/_nuxt/app.js?token=secret:1:2\n    at game.js:3:4',
    handled: false,
    url: '/play?alias=Captain#frag',
    id: 'session-id',
    salt: '42',
    screen: '1920x1080',
    language: 'en-GB',
    release: 'abc123',
    environment: 'production',
    tags: { area: 'game-load', alias: 'Captain', email: 'person@example.com' },
    alias: 'Captain',
    avatar: { kind: 'preset', presetId: 'gear' },
    score: 1234,
    user: { email: 'person@example.com' },
    request: { url: 'https://game.example/play?alias=Captain' },
    breadcrumbs: [{ message: 'clicked' }],
    extra: { token: 'secret' },
    fingerprint: ['custom'],
  })

  expect(scrubbed).toEqual({
    version: 1,
    website: 'website-id',
    eventId: 'evt_1',
    timestamp: 1767000000,
    name: 'Error',
    message: 'Boom for [redacted-email] at https://game.example/play [redacted-auth]',
    stack: 'Error: Boom\n    at https://game.example/_nuxt/app.js:1:2\n    at game.js:3:4',
    handled: false,
    url: '/play',
    id: 'session-id',
    salt: '42',
    screen: '1920x1080',
    language: 'en-GB',
    release: 'abc123',
    environment: 'production',
    tags: { area: 'game-load' },
  })
  const serialized = JSON.stringify(scrubbed)
  for (const forbidden of ['Captain', 'person@example.com', 'gear', '1234', 'alias=', 'token=', 'secret', 'frag', 'clicked']) {
    expect(serialized).not.toContain(forbidden)
  }
})

it('drops invalid area tags and supports being stringified into the inline beforeSend script', () => {
  expect(scrubUmamiPayload('error', { name: 'Error', tags: { area: 'Bad Area!' } })).toEqual({ name: 'Error' })
  expect(scrubUmamiPayload('error', { name: 'Error', tags: { area: 'game-load', extra: 'x' } })).toEqual({
    name: 'Error',
    tags: { area: 'game-load' },
  })

  // app.vue embeds scrubUmamiPayload.toString() in a head script before the tracker loads.
  const rehydrated = new Function(`return (${scrubUmamiPayload.toString()})`)() as typeof scrubUmamiPayload
  expect(rehydrated('error', { name: 'Error', message: 'x', tags: { area: 'game-load' } })).toEqual({
    name: 'Error',
    message: 'x',
    tags: { area: 'game-load' },
  })
})

it('reports caught errors through Umami captureException with a sanitized area tag and swallows failures', () => {
  const captureException = vi.fn()
  vi.stubGlobal('window', { umami: { captureException } })
  const error = new Error('boom')
  expect(reportError(error, { area: 'game-load' })).toBeUndefined()
  expect(captureException).toHaveBeenCalledWith(error, { tags: { area: 'game-load' } })

  reportError(error, { area: 'Game Load!! <script>' })
  expect(captureException).toHaveBeenLastCalledWith(error, { tags: { area: 'unknown' } })

  captureException.mockImplementationOnce(() => {
    throw new Error('transport down')
  })
  expect(() => reportError(error, { area: 'game-load' })).not.toThrow()

  vi.stubGlobal('window', {})
  expect(() => reportError(error, { area: 'game-load' })).not.toThrow()
  vi.stubGlobal('window', undefined)
  expect(() => reportError(error, { area: 'game-load' })).not.toThrow()
})

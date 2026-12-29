import { expect, it } from 'vitest'
import { resolveUmamiScriptUrl } from '~/utils/umamiScriptUrl'

it('accepts http(s) URLs, treats empty as disabled, and disables malformed values', () => {
  expect(resolveUmamiScriptUrl('https://pip.nelson.zone/pip.js')).toEqual({
    url: 'https://pip.nelson.zone/pip.js',
    warning: null,
  })
  expect(resolveUmamiScriptUrl('http://localhost:3000/pip.js')).toEqual({
    url: 'http://localhost:3000/pip.js',
    warning: null,
  })
  expect(resolveUmamiScriptUrl('')).toEqual({ url: '', warning: null })
  expect(resolveUmamiScriptUrl('   ')).toEqual({ url: '', warning: null })
  expect(resolveUmamiScriptUrl(undefined)).toEqual({ url: '', warning: null })
  for (const raw of ['not a url', 'javascript:alert(1)', 'ftp://example.com/script.js']) {
    const result = resolveUmamiScriptUrl(raw)
    expect(result.url).toBe('')
    expect(result.warning).toContain('disabled')
    expect(result.warning).not.toContain('cloud.umami.is')
  }
})

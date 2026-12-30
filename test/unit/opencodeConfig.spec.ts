import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { CREDITS } from '~/data/credits'

const root = process.cwd()

it('configures the Chrome DevTools MCP server for the repository and credits it', () => {
  const config = JSON.parse(readFileSync(join(root, 'opencode.json'), 'utf8')) as {
    $schema?: string
    mcp?: { servers?: Record<string, unknown> }
  }
  expect(config.$schema).toBe('https://opencode.ai/config.json')
  expect(config.mcp?.servers?.['chrome-devtools']).toEqual({
    type: 'local',
    command: [
      'npx',
      '-y',
      'chrome-devtools-mcp@latest',
      '--no-usage-statistics',
      '--no-performance-crux',
      '--allowedUrlPattern',
      '*://localhost:8265/*',
      '--allowedUrlPattern',
      '*://127.0.0.1:8265/*',
    ],
  })
  expect(config.mcp?.servers?.['nuxt']).toEqual({
    type: 'remote',
    url: 'https://nuxt.com/mcp',
  })
  expect(readFileSync(join(root, 'nuxt.config.ts'), 'utf8')).toMatch(/devServer:\s*\{\s*port:\s*8265\s*\}/)
  expect(CREDITS.find((entry) => entry.id === 'chrome-devtools-mcp')).toMatchObject({
    category: 'library',
    title: 'Chrome DevTools MCP',
    packageName: 'chrome-devtools-mcp',
    version: '1.17.0',
    creator: 'Chrome DevTools team and contributors',
    sourceUrl: 'https://github.com/ChromeDevTools/chrome-devtools-mcp',
    licence: 'BSD-3-Clause',
    licenceUrl: 'https://opensource.org/license/bsd-3-clause',
    buildOnly: true,
  })
})

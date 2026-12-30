import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { CREDITS } from '~/data/credits'

const root = process.cwd()
const read = (rel: string) => readFileSync(join(root, rel), 'utf8')

it('configures installable PWA manifest metadata', () => {
  const pkg = JSON.parse(read('package.json')) as { dependencies: Record<string, string> }
  expect(pkg.dependencies['@vite-pwa/nuxt']).toBe('2.0.5')

  const config = read('nuxt.config.ts')
  expect(config).toContain("'@vite-pwa/nuxt'")
  expect(config).toContain("strategies: 'generateSW'")
  expect(config).toContain("registerType: 'prompt'")
  expect(config).toContain("name: 'tank-game'")
  expect(config).toContain("short_name: 'tank-game'")
  expect(config).toContain("start_url: '/'")
  expect(config).toContain("scope: '/'")
  expect(config).toContain("display: 'standalone'")
  expect(config).toContain("theme_color: '#ff8008'")
  expect(config).toContain("background_color: '#191919'")

  const credit = CREDITS.find((entry) => entry.id === 'vite-pwa-nuxt')
  expect(credit).toMatchObject({
    category: 'library',
    packageName: '@vite-pwa/nuxt',
    version: '2.0.5',
    licence: 'MIT',
  })
})

it('removes the redundant globs injected by @vite-pwa/nuxt', () => {
  const config = read('nuxt.config.ts')
  expect(config).toContain("'pwa:beforeBuildServiceWorker'")
  expect(config).toContain("'**/_payload.json'")
  expect(config).toContain("'_nuxt/builds/**/*.json'")
})

it('declares the expected PWA icon paths and Apple touch icon', () => {
  const config = read('nuxt.config.ts')
  for (const icon of ['icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png']) {
    expect(config).toContain(icon)
  }
})

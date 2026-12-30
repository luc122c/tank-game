import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { CREDITS } from '~/data/credits'

const root = process.cwd()
const read = (rel: string) => readFileSync(join(root, rel), 'utf8')

it('configures Nuxt Skew Protection for the static site with cookie-free polling and persistent build history', () => {
  const pkg = JSON.parse(read('package.json')) as {
    dependencies: Record<string, string>
  }
  expect(pkg.dependencies['nuxt-skew-protection']).toMatch(/^\^?2\.1\.1$/)
  const config = read('nuxt.config.ts')
  expect(config).toContain("'nuxt-skew-protection'")
  expect(config).toMatch(/skewProtection:\s*\{[\s\S]*updateStrategy:\s*'polling'/)
  expect(config).toMatch(/skewProtection:\s*\{[\s\S]*reloadStrategy:\s*'prompt'/)
  expect(config).toMatch(/skewProtection:\s*\{[\s\S]*cookie:\s*false/)
  expect(config).toMatch(/skewProtection:\s*\{[\s\S]*driver:\s*'fs-lite'/)
  expect(config).toMatch(/skewProtection:\s*\{[\s\S]*base:\s*'node_modules\/\.cache\/nuxt-seo\/skew-protection'/)

  const credit = CREDITS.find((entry) => entry.id === 'nuxt-skew-protection')
  expect(credit).toMatchObject({
    category: 'library',
    packageName: 'nuxt-skew-protection',
    version: '2.1.1',
    licence: 'MIT',
    usedIn: ['site'],
  })
  expect(credit?.buildOnly).not.toBe(true)
  expect(credit?.licenceUrl).toContain('opensource.org/license/mit')
})

it('keeps build metadata and the skew-protection service worker out of immutable caching', () => {
  const headers = read('public/_headers')
  expect(headers).toMatch(/\/_nuxt\/\*\n\s+Cache-Control: public, max-age=31536000, immutable/)
  expect(headers).toMatch(/\/_nuxt\/builds\/\*\n\s+! Cache-Control\n\s+Cache-Control: no-store/)
  expect(headers).toMatch(/\/_nuxt-skew-sw\.js\n\s+Cache-Control: public, max-age=0, must-revalidate/)
})

it('documents skew protection, persistent storage and the PWA update-banner future idea', () => {
  const readme = read('README.md')
  expect(readme).toContain('nuxt-skew-protection')
  expect(readme).toContain('node_modules/.cache/nuxt-seo/skew-protection')
  expect(readme).toContain('_nuxt/builds/latest.json')
  expect(readme).toContain('_nuxt-skew-sw.js')
  const decisions = read('research/refinements/decisions.md')
  expect(decisions).toMatch(/PWA with an update announcement\/banner/i)
  expect(decisions).toMatch(/nuxt-skew-protection/)
})

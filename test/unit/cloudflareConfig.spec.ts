import { expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { CREDITS } from '~/data/credits'

const root = process.cwd()
const read = (rel: string) => readFileSync(join(root, rel), 'utf8')

it('configures Workers Static Assets for the generated Nuxt output', () => {
  const config = JSON.parse(read('wrangler.jsonc')) as {
    name: string
    compatibility_date: string
    previews?: unknown
    preview_urls?: boolean
    main?: string
    routes: { pattern: string; custom_domain: boolean }[]
    assets: Record<string, unknown>
  }
  expect(config.name).toBe('tank-game')
  expect(config.compatibility_date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  expect(config.previews).toEqual({})
  expect(config.preview_urls).toBe(true)
  expect(config.main).toBeUndefined()
  expect(config.routes).toEqual([{ pattern: 'tank.nelson.zone', custom_domain: true }])
  expect(config.assets).toEqual({
    directory: './.output/public',
    html_handling: 'drop-trailing-slash',
    not_found_handling: '404-page',
  })
})

it('provides local Cloudflare preview and deploy scripts backed by pinned Wrangler', () => {
  const pkg = JSON.parse(read('package.json')) as {
    scripts: Record<string, string>
    devDependencies: Record<string, string>
  }
  expect(pkg.devDependencies.wrangler).toMatch(/^(\^|~)?4\./)
  expect(pkg.scripts['preview:cloudflare']).toContain('npm run generate')
  expect(pkg.scripts['preview:cloudflare']).toContain('wrangler dev')
  expect(pkg.scripts['deploy:cloudflare']).toContain('npm run generate')
  expect(pkg.scripts['deploy:cloudflare']).toContain('wrangler deploy')
  const wrangler = CREDITS.find((entry) => entry.id === 'wrangler')
  expect(wrangler).toMatchObject({
    category: 'library',
    packageName: 'wrangler',
    licence: 'MIT OR Apache-2.0',
    buildOnly: true,
  })
  expect(wrangler?.version).toBe(pkg.devDependencies.wrangler?.replace(/^[\^~]/, ''))
  expect(CREDITS.find((entry) => entry.id === 'service-cloudflare-workers')).toMatchObject({
    category: 'service',
    title: 'Cloudflare Workers (Static Assets)',
    usedIn: ['site'],
  })
  const services = CREDITS.filter((entry) => entry.category === 'service')
  expect(services.map((entry) => entry.id)).toEqual(['service-cloudflare-workers', 'service-umami'])
  expect(CREDITS.find((entry) => entry.id === 'service-umami')).toMatchObject({
    category: 'service',
    title: 'Umami (self-hosted analytics)',
    creator: 'Umami Software',
    licence: 'MIT',
    usedIn: ['site'],
  })
})

it('defines security headers and cache rules via Cloudflare _headers', () => {
  const headers = read('public/_headers')
  expect(headers).toMatch(/^\/\*\n\s+X-Content-Type-Options: nosniff$/m)
  expect(headers).toContain('Referrer-Policy: strict-origin-when-cross-origin')
  expect(headers).toContain('X-Frame-Options: DENY')
  expect(headers).toContain('Strict-Transport-Security: max-age=31536000; includeSubDomains')
  expect(headers).toContain("Content-Security-Policy: default-src 'self'")
  expect(headers).toContain("manifest-src 'self'")
  expect(headers).toContain("frame-ancestors 'none'")
  expect(headers).toMatch(/\/sw\.js\n\s+Cache-Control: public, max-age=0, must-revalidate/)
  expect(headers).toMatch(/\/manifest\.webmanifest\n\s+Cache-Control: public, max-age=0, must-revalidate/)
  expect(headers).toMatch(/\/_nuxt\/\*\n\s+Cache-Control: public, max-age=31536000, immutable/)
  for (const path of ['/favicon.svg', '/models/*', '/textures/*', '/licenses/*']) {
    expect(headers).toMatch(new RegExp(`${path.replaceAll('*', '\\*')}\\n\\s+Cache-Control: public, max-age=604800`))
  }
})

it('uses Cloudflare Workers Builds Git integration instead of a deploy workflow', () => {
  const ci = read('.github/workflows/ci.yml')
  expect(ci).toContain('corepack enable')
  expect(ci).toContain('corepack npx wrangler deploy --dry-run')
  expect(read('nuxt.config.ts')).toContain('deployConfig: false')
  expect(read('.gitignore')).toContain('.wrangler/')
  expect(existsSync(join(root, '.github/workflows/deploy-cloudflare.yml'))).toBe(false)
  const readme = read('README.md')
  expect(readme).toContain('Workers Builds')
  expect(readme).toContain('corepack npm run generate')
  expect(readme).toContain('corepack npx wrangler deploy')
  for (const variable of [
    'NUXT_PUBLIC_UMAMI_SCRIPT_URL',
    'NUXT_PUBLIC_UMAMI_WEBSITE_ID',
    'NUXT_PUBLIC_UMAMI_DOMAINS',
    'NUXT_PUBLIC_APP_RELEASE',
    'NUXT_PUBLIC_APP_ENVIRONMENT',
  ]) {
    expect(readme).toContain(variable)
  }
  expect(readme.toLowerCase()).not.toContain('glitchtip')
  expect(readme.toLowerCase()).not.toContain('sentry')
  const envExample = read('.env.example')
  for (const variable of [
    'NUXT_PUBLIC_UMAMI_SCRIPT_URL',
    'NUXT_PUBLIC_UMAMI_WEBSITE_ID',
    'NUXT_PUBLIC_UMAMI_DOMAINS',
    'NUXT_PUBLIC_APP_ENVIRONMENT',
    'NUXT_PUBLIC_APP_RELEASE',
  ]) {
    expect(envExample).toContain(`${variable}=`)
  }
  expect(envExample).toMatch(/NUXT_PUBLIC_UMAMI_SCRIPT_URL=\n/)
  expect(envExample).toMatch(/NUXT_PUBLIC_UMAMI_WEBSITE_ID=\n/)
})

import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { CREDITS } from '~/data/credits'

const root = process.cwd()
const read = (rel: string) => readFileSync(join(root, rel), 'utf8')

it('configures Workers Static Assets for the generated Nuxt output', () => {
  const config = JSON.parse(read('wrangler.jsonc')) as {
    name: string
    compatibility_date: string
    main?: string
    assets: Record<string, unknown>
  }
  expect(config.name).toBe('tank-game')
  expect(config.compatibility_date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  expect(config.main).toBeUndefined()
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
})

it('defines security headers and cache rules via Cloudflare _headers', () => {
  const headers = read('public/_headers')
  expect(headers).toMatch(/^\/\*\n\s+X-Content-Type-Options: nosniff$/m)
  expect(headers).toContain('Referrer-Policy: strict-origin-when-cross-origin')
  expect(headers).toContain('X-Frame-Options: DENY')
  expect(headers).toMatch(/\/_nuxt\/\*\n\s+Cache-Control: public, max-age=31536000, immutable/)
  for (const path of ['/favicon.svg', '/models/*', '/textures/*', '/licenses/*']) {
    expect(headers).toMatch(new RegExp(`${path.replaceAll('*', '\\*')}\\n\\s+Cache-Control: public, max-age=604800`))
  }
})

it('deploys the static build to Cloudflare Workers from main or manual dispatch', () => {
  const ci = read('.github/workflows/ci.yml')
  expect(ci).toContain('npx wrangler deploy --dry-run')
  expect(read('.gitignore')).toContain('.wrangler/')
  const workflow = read('.github/workflows/deploy-cloudflare.yml')
  expect(workflow).toContain('branches: [main]')
  expect(workflow).toContain('workflow_dispatch:')
  expect(workflow).toContain('cloudflare/wrangler-action@953926a2e2182532811c01a25e53647d93bf07c0 # v4.1.3')
  expect(workflow).toContain('secrets.CLOUDFLARE_API_TOKEN')
  expect(workflow).toContain('secrets.CLOUDFLARE_ACCOUNT_ID')
  expect(workflow).toContain('packageManager: npm')
  expect(workflow).toContain('command: deploy')
  expect(workflow).toContain('npm ci')
  expect(workflow).toContain('npm run generate')
  for (const variable of [
    'NUXT_PUBLIC_UMAMI_SCRIPT_URL',
    'NUXT_PUBLIC_UMAMI_WEBSITE_ID',
    'NUXT_PUBLIC_UMAMI_DOMAINS',
    'NUXT_PUBLIC_APP_RELEASE',
    'NUXT_PUBLIC_APP_ENVIRONMENT',
  ]) {
    expect(workflow).toContain(variable)
  }
  expect(workflow).not.toMatch(/pull_request/)
  expect(workflow.toLowerCase()).not.toContain('glitchtip')
  expect(workflow.toLowerCase()).not.toContain('sentry')
})

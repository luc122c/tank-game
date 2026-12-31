import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { $fetch, fetch as httpFetch, setup, useTestContext } from '@nuxt/test-utils/e2e'

const rootDir = fileURLToPath(new URL('../..', import.meta.url))

await setup({
  rootDir,
  build: true,
  server: true,
})

const forbidden = ['Tank! Tank! Tank!', 'City Run', 'Tank Rodeo', 'tanktanktank']

function builtTextFiles(dir: string): string[] {
  const files: string[] = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) {
      files.push(...builtTextFiles(full))
    } else if (/\.(?:html|js|mjs|json|css|svg|txt|md|xml)$/i.test(entry)) {
      files.push(full)
    }
  }
  return files
}

describe('public static routes', () => {
  it('serves the landing page with Play and How to Play links', async () => {
    const html = await $fetch('/')
    expect(html).not.toContain('data-ssr="false"')
    expect(html).not.toContain('<div id="__nuxt"></div>')
    expect(html).toMatch(/<html\s+lang="en"/)
    expect(html).toContain('<meta name="viewport" content="width=device-width, initial-scale=1">')
    expect(html).toContain('<title>tank-game</title>')
    expect(html).toContain('<meta name="description" content="An original browser tank game: a four-tank PvE squad fights through a city arena.">')
    expect(html).toContain('<link rel="icon" type="image/svg+xml" href="/favicon.svg">')
    expect(html).toContain('href="/play"')
    expect(html).toContain('href="/how-to-play"')
    expect(html).toContain('href="/credits"')
    expect(html).not.toContain('href="/licences"')
    // Development-only debug navigation must not ship in production builds.
    expect(html).not.toContain('href="/debug/models"')
    expect(html).toMatch(/Top scores/i)
    // Default runtime config leaves analytics/error endpoints empty: no tracker script is injected in tests.
    expect(html).not.toContain('data-website-id')
    for (const term of forbidden) expect(html.toLowerCase()).not.toContain(term.toLowerCase())
  })

  it('serves the content pages with expected headings', async () => {
    const howTo = await $fetch('/how-to-play')
    expect(howTo).not.toContain('data-ssr="false"')
    expect(howTo).not.toContain('<div id="__nuxt"></div>')
    expect(howTo).toMatch(/How to play/i)
    expect(howTo).toMatch(/auto-lock/i)
    expect(howTo).toMatch(/Alpha/)
    expect(howTo).toContain('Enemy and pickup field guide')
    expect(howTo).toContain('Loading 3D field guide')
    const credits = await $fetch('/credits')
    expect(credits).not.toContain('data-ssr="false"')
    expect(credits).not.toContain('<div id="__nuxt"></div>')
    expect(credits).toMatch(/<h1[^>]*>Credits<\/h1>/)
    expect(credits).toContain('Three.js')
    expect(credits).toContain('Licence texts')
    expect(credits).toContain('MIT')
    expect(credits).toContain('/licenses/THIRD-PARTY-NOTICES.md')
    for (const term of forbidden) expect(credits.toLowerCase()).not.toContain(term.toLowerCase())
  })

  it('returns 404 for the removed /licences route', async () => {
    const response = await httpFetch('/licences')
    expect(response.status).toBe(404)
  })

  it('serves the privacy page and links it from the footer', async () => {
    const privacy = await $fetch('/privacy')
    expect(privacy).not.toContain('data-ssr="false"')
    expect(privacy).not.toContain('<div id="__nuxt"></div>')
    expect(privacy).toMatch(/<h1[^>]*>Privacy<\/h1>/)
    expect(privacy).toMatch(/Umami/)
    expect(privacy).not.toMatch(/GlitchTip/)
    expect(privacy).toMatch(/Error reports/i)
    expect(privacy).toMatch(/Cloudflare Workers/)
    expect(privacy).toContain('href="/privacy"')
    expect(privacy).not.toMatch(/GDPR compliant/i)
  })

  it('serves /play as a client-only shell without a server error', async () => {
    const play = await $fetch('/play')
    expect(play).toContain('<div id="__nuxt">')
    expect(play).toContain('data-ssr="false"')
    expect(play).not.toContain('Internal Server Error')
    expect(play).toContain('/_nuxt/')
  })

  it('keeps build metadata available in the static test server', async () => {
    const latest = await $fetch('/_nuxt/builds/latest.json') as {
      skewProtection?: { versions?: Record<string, { timestamp: string }> }
    }
    const versions = latest.skewProtection?.versions ?? {}
    expect(Object.keys(versions).length).toBeGreaterThanOrEqual(1)
    for (const version of Object.values(versions)) expect(version.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T/)

    const manifest = await $fetch('/manifest.webmanifest') as Record<string, unknown>
    expect(manifest).toMatchObject({
      id: '/',
      name: 'tank-game',
      short_name: 'tank-game',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      orientation: 'landscape',
      theme_color: '#ff8008',
      background_color: '#191919',
    })
  })

  it('omits the dev-only debug model gallery from production builds', async () => {
    const response = await httpFetch('/debug/models')
    expect(response.status).toBe(404)
    const ctx = useTestContext()
    const outputDir = ctx.nuxt?.options.nitro?.output?.dir ?? join(rootDir, '.output')
    const files = builtTextFiles(join(outputDir, 'public'))
    const debugFiles = files.filter((file) => {
      const rel = relative(join(outputDir, 'public'), file).replaceAll('\\', '/')
      return rel === 'debug' || rel.startsWith('debug/')
    })
    expect(debugFiles).toEqual([])
    const debugCopy = files.filter((file) => {
      const content = readFileSync(file, 'utf8')
      return content.includes('Model gallery') || content.includes('All game models')
    })
    expect(debugCopy).toEqual([])
  })

  it('ships no forbidden names in the built HTML or client JS chunks', () => {
    const ctx = useTestContext()
    const outputDir = ctx.nuxt?.options.nitro?.output?.dir ?? join(rootDir, '.output')
    const files = builtTextFiles(join(outputDir, 'public'))
    expect(files.some((file) => /\.m?js$/.test(file))).toBe(true)
    const leaks: string[] = []
    for (const file of files) {
      const content = readFileSync(file, 'utf8').toLowerCase()
      for (const term of forbidden) {
        if (content.includes(term.toLowerCase())) {
          leaks.push(`${relative(rootDir, file)}: ${term}`)
        }
      }
    }
    expect(leaks).toEqual([])
  })
})

import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { $fetch, setup } from '@nuxt/test-utils/e2e'

await setup({
  rootDir: fileURLToPath(new URL('../..', import.meta.url)),
  build: true,
  server: true,
})

const forbidden = ['Tank! Tank! Tank!', 'City Run', 'Tank Rodeo', 'tanktanktank']

describe('public static routes', () => {
  it('serves the landing page with Play and How to Play links', async () => {
    const html = await $fetch('/')
    expect(html).toContain('href="/play"')
    expect(html).toContain('href="/how-to-play"')
    expect(html).toContain('href="/credits"')
    expect(html).toContain('href="/licences"')
    expect(html).toMatch(/Top scores/i)
    // Default runtime config leaves analytics/error endpoints empty: no tracker script is injected in tests.
    expect(html).not.toContain('data-website-id')
    for (const term of forbidden) expect(html.toLowerCase()).not.toContain(term.toLowerCase())
  })

  it('serves the content pages with expected headings', async () => {
    const howTo = await $fetch('/how-to-play')
    expect(howTo).toMatch(/How to play/i)
    expect(howTo).toMatch(/auto-lock/i)
    expect(howTo).toMatch(/Alpha/)
    const credits = await $fetch('/credits')
    expect(credits).toMatch(/<h1[^>]*>Credits<\/h1>/)
    expect(credits).toContain('Three.js')
    const licences = await $fetch('/licences')
    expect(licences).toMatch(/<h1[^>]*>Licences<\/h1>/)
    expect(licences).toContain('MIT')
    expect(licences).toContain('/licenses/THIRD-PARTY-NOTICES.md')
    for (const term of forbidden) expect((credits + licences).toLowerCase()).not.toContain(term.toLowerCase())
  })

  it('serves the privacy page and links it from the footer', async () => {
    const privacy = await $fetch('/privacy')
    expect(privacy).toMatch(/<h1[^>]*>Privacy<\/h1>/)
    expect(privacy).toMatch(/Umami/)
    expect(privacy).toMatch(/GlitchTip/)
    expect(privacy).toContain('href="/privacy"')
    expect(privacy).not.toMatch(/GDPR compliant/i)
  })

  it('serves /play as a client-only shell without a server error', async () => {
    const play = await $fetch('/play')
    expect(play).toContain('<div id="__nuxt">')
    expect(play).not.toContain('Internal Server Error')
    expect(play).toContain('/_nuxt/')
  })
})

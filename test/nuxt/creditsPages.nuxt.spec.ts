import { expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import Credits from '~/pages/credits.vue'
import HowToPlay from '~/pages/how-to-play.vue'
import Index from '~/pages/index.vue'

it('renders credits, licence badges, licence texts and attribution on one page', async () => {
  const page = await mountSuspended(Credits)
  const headings = page.findAll('h1,h2,h3').map(h => h.text())
  expect(headings).toContain('Credits')
  expect(headings).toContain('Licence texts')
  expect(headings).toContain('Libraries')
  expect(headings).toContain('Three.js')
  const text = page.text()
  expect(text).toContain('MIT')
  expect(text).toContain('Apache-2.0')
  expect(text).toContain('CC BY 4.0')
  expect(text).toContain('None yet')
  expect(text).toContain('Cloudflare Workers')
  expect(text).toContain('Umami')
  expect(text).toContain('Lorc')
  expect(text).toContain('Delapouite')
  for (const removed of ['GlitchTip', 'Valkey', 'PostgreSQL', 'Caddy']) {
    expect(text).not.toContain(removed)
  }
  const hrefs = page.findAll('a').map(a => a.attributes('href'))
  expect(hrefs).toEqual(expect.arrayContaining([
    '/licenses/MIT.txt',
    '/licenses/Apache-2.0.txt',
    '/licenses/CC0-1.0.txt',
    '/licenses/CC-BY-4.0.txt',
    '/licenses/CC-BY-3.0.txt',
    '/licenses/THIRD-PARTY-NOTICES.md',
  ]))
  const externalLinks = page.findAll('a[href^="http"]')
  expect(externalLinks.length).toBeGreaterThan(0)
  for (const link of externalLinks) {
    expect(link.attributes('rel')).toContain('noopener')
    expect(link.attributes('rel')).toContain('noreferrer')
  }
})

it('renders how-to-play with the locked controls and auto-lock explanation', async () => {
  const page = await mountSuspended(HowToPlay)
  const text = page.text().toLowerCase()
  for (const word of ['forward', 'reverse', 'left', 'right', 'fire', 'auto-lock', 'central field']) {
    expect(text).toContain(word)
  }
  expect(page.find('input, textarea').exists()).toBe(false)
  expect(text).not.toContain('free-text')
})

it('links to the combined credits page from the landing page and drops /licences', async () => {
  const page = await mountSuspended(Index)
  const hrefs = page.findAll('a').map(a => a.attributes('href'))
  expect(hrefs).toContain('/credits')
  expect(hrefs).toContain('/privacy')
  expect(hrefs).toContain('/play')
  expect(hrefs).toContain('/how-to-play')
  expect(hrefs).not.toContain('/licences')
})

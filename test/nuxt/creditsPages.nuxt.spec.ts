import { expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import Credits from '~/pages/credits.vue'
import Licences from '~/pages/licences.vue'
import HowToPlay from '~/pages/how-to-play.vue'
import Index from '~/pages/index.vue'

it('renders the credits page grouped with source and licence links', async () => {
  const page = await mountSuspended(Credits)
  const headings = page.findAll('h1,h2,h3').map(h => h.text())
  expect(headings).toContain('Credits')
  expect(headings).toContain('Three.js')
  expect(page.text()).toContain('MIT')
  expect(page.text()).toContain('CC BY 4.0')
  const externalLinks = page.findAll('a[href^="http"]')
  expect(externalLinks.length).toBeGreaterThan(0)
  for (const link of externalLinks) {
    expect(link.attributes('rel')).toContain('noopener')
    expect(link.attributes('rel')).toContain('noreferrer')
  }
})

it('renders the licences page with libraries and licence badges', async () => {
  const page = await mountSuspended(Licences)
  const headings = page.findAll('h1,h2,h3').map(h => h.text())
  expect(headings).toContain('Licences')
  expect(headings).toContain('Libraries')
  const text = page.text()
  expect(text).toContain('MIT')
  expect(text).toContain('Apache-2.0')
  expect(text).toContain('None yet')
  for (const service of ['Umami', 'PostgreSQL', 'Caddy', 'Cloudflare Workers']) {
    expect(text).toContain(service)
  }
  expect(text).not.toContain('GlitchTip')
  expect(text).not.toContain('Valkey')
  const hrefs = page.findAll('a').map(a => a.attributes('href'))
  expect(hrefs).toEqual(expect.arrayContaining([
    '/licenses/MIT.txt',
    '/licenses/Apache-2.0.txt',
    '/licenses/CC0-1.0.txt',
    '/licenses/CC-BY-4.0.txt',
    '/licenses/CC-BY-3.0.txt',
    '/licenses/THIRD-PARTY-NOTICES.md',
  ]))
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

it('links to credits and licences from the landing page', async () => {
  const page = await mountSuspended(Index)
  const hrefs = page.findAll('a').map(a => a.attributes('href'))
  expect(hrefs).toContain('/credits')
  expect(hrefs).toContain('/licences')
  expect(hrefs).toContain('/play')
  expect(hrefs).toContain('/how-to-play')
})

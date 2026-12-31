import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import {
  FALLBACK_FAVICON_PALETTE,
  buildFaviconSvg,
  faviconDataUrl,
  paletteFromCss,
  syncFavicon,
} from '~/utils/favicon'

it('builds the favicon SVG from palette tokens and escapes attribute values', () => {
  const svg = buildFaviconSvg({
    background: '#191919',
    hull: '#ff8008',
    turret: '#f5f5f5',
    barrel: '#ffb066',
  })
  expect(svg).toContain('viewBox="0 0 64 64"')
  for (const color of ['#191919', '#ff8008', '#f5f5f5', '#ffb066']) {
    expect(svg).toContain(`fill="${color}"`)
  }

  const escaped = buildFaviconSvg({ ...FALLBACK_FAVICON_PALETTE, background: '"><script>' })
  expect(escaped).not.toContain('<script>')
  expect(escaped).toContain('&quot;&gt;&lt;script&gt;')
  expect(faviconDataUrl(FALLBACK_FAVICON_PALETTE)).toMatch(/^data:image\/svg\+xml,/)
})

it('reads the favicon palette from CSS custom properties with safe fallbacks', () => {
  const values: Record<string, string> = {
    '--color-black': ' #191919 ',
    '--color-primary': ' #ff8008 ',
    '--color-text': ' #f5f5f5 ',
    '--accent-strong': ' #ffb066 ',
  }
  expect(paletteFromCss((property) => values[property] ?? '')).toEqual({
    background: '#191919',
    hull: '#ff8008',
    turret: '#f5f5f5',
    barrel: '#ffb066',
  })
  expect(paletteFromCss(() => '')).toEqual(FALLBACK_FAVICON_PALETTE)
})

it('replaces the existing favicon href with a CSS-variable-derived SVG data URL', () => {
  const link = { rel: 'icon', type: '', href: '/favicon.svg' }
  const appended: unknown[] = []
  const doc = {
    documentElement: {},
    querySelector: () => link,
    head: { appendChild: (node: unknown) => appended.push(node) },
  } as unknown as Document

  syncFavicon(doc)
  expect(link.type).toBe('image/svg+xml')
  expect(link.href).toMatch(/^data:image\/svg\+xml,/)
  const svg = decodeURIComponent(link.href.slice('data:image/svg+xml,'.length))
  expect(svg).toContain('#191919')
  expect(svg).toContain('#ff8008')
  expect(appended).toHaveLength(0)
})

it('keeps the static fallback favicon on the current orange palette', () => {
  const svg = readFileSync(join(process.cwd(), 'public/favicon.svg'), 'utf8')
  const pwaIcon = readFileSync(join(process.cwd(), 'public/icons/icon.svg'), 'utf8')
  for (const color of Object.values(FALLBACK_FAVICON_PALETTE)) {
    expect(svg).toContain(`fill="${color}"`)
  }
  expect(pwaIcon).toBe(svg)
  expect(svg).not.toContain('#1fc7b8')
  expect(svg).not.toContain('#8ff4e8')
  expect(svg).not.toContain('#0f1216')
})

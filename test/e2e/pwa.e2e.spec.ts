import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { setup, useTestContext } from '@nuxt/test-utils/e2e'

const rootDir = fileURLToPath(new URL('../..', import.meta.url))

await setup({ rootDir, build: true, server: true })

it('generates an install manifest and a safe Workbox precache', () => {
  const ctx = useTestContext()
  const publicDir = join(ctx.nuxt?.options.nitro?.output?.publicDir ?? join(rootDir, '.output/public'))

  const manifestPath = join(publicDir, 'manifest.webmanifest')
  expect(existsSync(manifestPath)).toBe(true)
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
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
  expect(manifest.icons).toEqual(expect.arrayContaining([
    expect.objectContaining({ src: 'icons/icon-192.png', sizes: '192x192', purpose: 'any' }),
    expect.objectContaining({ src: 'icons/icon-512.png', sizes: '512x512', purpose: 'any' }),
    expect.objectContaining({ src: 'icons/icon-maskable-512.png', sizes: '512x512', purpose: 'maskable' }),
  ]))

  const swPath = join(publicDir, 'sw.js')
  expect(existsSync(swPath)).toBe(true)
  const sw = readFileSync(swPath, 'utf8')
  expect(sw).toContain('tank-game-models')
  expect(sw).toContain('tank-game-textures')
  expect(sw).toContain('models/quaternius-tank.glb')
  expect(sw).toContain('textures/asphalt.webp')
  expect(sw).not.toContain('_nuxt/builds/')
  expect(sw).not.toContain('_nuxt-skew-sw.js')
  expect(sw).not.toContain('umami')
  expect(sw).not.toContain('tank-game:v1:')

  for (const required of ['models/quaternius-tank.glb', 'textures/asphalt.webp', 'textures/concrete.webp', 'textures/facade.webp']) {
    expect(existsSync(join(publicDir, required))).toBe(true)
  }
})

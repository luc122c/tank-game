import { expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { CREDITS } from '~/data/credits'
import { validateCredits } from '~/utils/credits'

const root = process.cwd()
const publicDir = join(root, 'public')

function listFiles(dir: string): string[] {
  const result: string[] = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) result.push(...listFiles(full))
    else result.push(full)
  }
  return result
}

it('validates the full credits manifest with attribution and existing local files', () => {
  expect(validateCredits(CREDITS, {
    requireAttribution: true,
    fileExists: (localPath) => existsSync(join(publicDir, localPath)),
  })).toEqual([])
  for (const entry of CREDITS) {
    if (entry.localPath) expect(existsSync(join(publicDir, entry.localPath))).toBe(true)
  }
  const ids = CREDITS.map((entry) => entry.id)
<<<<<<< HEAD
  expect(ids).toEqual(expect.arrayContaining([
    'nuxt',
    'nuxt-skew-protection',
    'vite-pwa-nuxt',
    'sass',
    'three',
    'vueuse-core',
    'vitest',
  ]))
=======
  expect(ids).toEqual(expect.arrayContaining(['nuxt', 'nuxt-skew-protection', 'vite-pwa-nuxt', 'three', 'vueuse-core', 'vitest']))
>>>>>>> 1b74510 (feat: add installable PWA with offline caching and update prompts)
  const textures = CREDITS.filter((entry) => entry.category === 'texture')
  expect(textures).toHaveLength(3)
  for (const texture of textures) {
    expect(texture).toMatchObject({
      licence: 'CC0-1.0',
      usedIn: ['city'],
      changes: 'Resized to 512px, converted to WebP; applied as tiling material',
    })
    expect(texture.localPath).toMatch(/^textures\/[a-z]+\.webp$/)
    expect(texture.creator?.toLowerCase()).toContain('ambientcg')
    expect(texture.sourceUrl).toMatch(/^https:\/\/ambientcg\.com\//)
  }
})

it('covers every direct dependency and devDependency with a CREDITS package entry', () => {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  const names = [...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})]
  const credited = new Set(CREDITS.map((entry) => entry.packageName).filter(Boolean))
  expect(names.filter((name) => !credited.has(name))).toEqual([])
})

it('lists every installed production package in the generated third-party notices', () => {
  const stdout = execFileSync('npm', ['ls', '--omit=dev', '--all', '--json'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
  const tree = JSON.parse(stdout)
  const names = new Set<string>()
  const walk = (deps: Record<string, { version?: string; dependencies?: Record<string, unknown> }> | undefined) => {
    if (!deps) return
    for (const [name, info] of Object.entries(deps)) {
      if (typeof info?.version === 'string' && info.version) names.add(name)
      walk(info?.dependencies as never)
    }
  }
  walk(tree.dependencies)
  expect(names.size).toBeGreaterThan(100)
  const notices = readFileSync(join(publicDir, 'licenses', 'THIRD-PARTY-NOTICES.md'), 'utf8')
  expect(names.size).toBeGreaterThan(0)
  // Platform-specific optional binaries are only installed for the runner's OS/CPU,
  // so the committed notices (generated on macOS) cannot be expected to list Linux ones.
  const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8')) as {
    packages?: Record<string, { os?: unknown; cpu?: unknown }>
  }
  const platformSpecific = new Set<string>()
  for (const [path, entry] of Object.entries(lock.packages ?? {})) {
    const hasPlatform = (Array.isArray(entry.os) && entry.os.length > 0) || (Array.isArray(entry.cpu) && entry.cpu.length > 0)
    if (!hasPlatform) continue
    const name = path.split('node_modules/').pop()
    if (name) platformSpecific.add(name)
  }
  const missing = [...names]
    .filter((name) => !platformSpecific.has(name))
    .filter((name) => !notices.includes(`## ${name}@`))
  expect(missing).toEqual([])
  expect(notices).toContain('## nuxt@')
  expect(notices).toContain('## vue@')
  expect(notices).toContain('## three@')
})

it('maps every public asset file (except public/licenses/** and hosting metadata) to a CREDITS localPath and checks texture files', () => {
  const allPublicFiles = listFiles(publicDir)
    .map((file) => relative(publicDir, file).replaceAll('\\', '/'))
    .filter((path) => !path.startsWith('licenses/') && path !== '_headers')
  expect(allPublicFiles).toEqual(expect.arrayContaining([
    'textures/asphalt.webp',
    'textures/concrete.webp',
    'textures/facade.webp',
    'models/quaternius-tank.glb',
    'favicon.svg',
    'icons/icon-192.png',
    'icons/icon-512.png',
    'icons/icon-maskable-512.png',
    'icons/apple-touch-icon.png',
  ]))
  const pwaIconCredit = CREDITS.find((entry) => entry.id === 'original-pwa-icons')
  expect(pwaIconCredit).toMatchObject({
    category: 'original',
    licence: 'CC-BY-4.0',
    localPath: 'icons/icon.svg',
  })
  const iconCredit = CREDITS.find((entry) => entry.id === 'game-icons')
  expect(iconCredit).toMatchObject({
    category: 'font-ui',
    creator: 'Lorc, Delapouite, Carl Olsen, sbed',
    licence: 'CC-BY-3.0',
  })
  expect(iconCredit?.attributionText).toContain('Game Icons')
  for (const author of ['Lorc', 'Delapouite', 'Carl Olsen', 'sbed']) {
    expect(iconCredit?.attributionText).toContain(author)
  }
  expect(existsSync(join(root, 'LICENSE'))).toBe(true)
  expect(readFileSync(join(root, 'LICENSE'), 'utf8')).toMatch(/MIT License/)
  expect(existsSync(join(root, 'ASSET-LICENSES.md'))).toBe(true)
  const notices = readFileSync(join(publicDir, 'licenses', 'THIRD-PARTY-NOTICES.md'), 'utf8')
  const noticeSection = (name: string) => notices
    .split(/\n## /)
    .find((block) => block.startsWith(`${name}@`)) ?? ''
  expect(notices).toMatch(/Permission is hereby granted, free of charge/i)
  expect(noticeSection('emoji-regex')).not.toContain('License declared in package.json')
  expect(noticeSection('ignore')).not.toContain('License declared in package.json')
  expect(noticeSection('type-fest')).toMatch(/CC0|MIT/)
  const modelCredit = CREDITS.find((entry) => entry.id === 'model-quaternius-tank')
  expect(modelCredit).toMatchObject({
    category: 'model',
    creator: 'Quaternius',
    licence: 'CC0-1.0',
    localPath: 'models/quaternius-tank.glb',
  })
  const localPaths = new Set(CREDITS.map((entry) => entry.localPath).filter(Boolean))
  expect(allPublicFiles.filter((path) => !localPaths.has(path))).toEqual([])

  for (const name of ['asphalt.webp', 'concrete.webp', 'facade.webp']) {
    const bytes = readFileSync(join(publicDir, 'textures', name))
    expect(bytes.length).toBeGreaterThan(1024)
    const isWebp = bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WEBP'
    const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
    expect(isWebp || isJpeg).toBe(true)
  }
})

it('ships full licence texts, links them from /credits, and hooks lazy texture loading with fallback', () => {
  for (const file of ['MIT.txt', 'Apache-2.0.txt', 'CC0-1.0.txt', 'CC-BY-4.0.txt', 'CC-BY-3.0.txt', 'THIRD-PARTY-NOTICES.md']) {
    const path = join(publicDir, 'licenses', file)
    expect(existsSync(path)).toBe(true)
    expect(statSync(path).size).toBeGreaterThan(500)
  }
  const creditsPage = readFileSync(join(root, 'app/pages/credits.vue'), 'utf8')
  for (const link of ['/licenses/MIT.txt', '/licenses/Apache-2.0.txt', '/licenses/CC0-1.0.txt', '/licenses/CC-BY-4.0.txt', '/licenses/CC-BY-3.0.txt', '/licenses/THIRD-PARTY-NOTICES.md']) {
    expect(creditsPage).toContain(link)
  }
  expect(existsSync(join(root, 'scripts/generate-third-party-notices.mjs'))).toBe(true)
  const renderer = readFileSync(join(root, 'app/game/render/renderer.ts'), 'utf8')
  expect(renderer).toContain('TextureLoader')
  expect(renderer).toContain('level.assets.textures')
  expect(renderer).toContain('loadAsync')
  expect(renderer).toContain('RepeatWrapping')
  expect(renderer).toContain('catch')
  expect(renderer).toContain('fall back to the flat material colour')
})

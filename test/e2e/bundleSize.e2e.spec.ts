import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { expect, it } from 'vitest'
import { $fetch, setup, useTestContext } from '@nuxt/test-utils/e2e'

const rootDir = fileURLToPath(new URL('../..', import.meta.url))

await setup({
  rootDir,
  build: true,
  server: true,
})

function listFiles(dir: string, prefix = ''): string[] {
  const files: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const relativePath = prefix ? `${prefix}/${entry.name}` : entry.name
    if (entry.isDirectory()) {
      files.push(...listFiles(join(dir, entry.name), relativePath))
    } else {
      files.push(relativePath)
    }
  }
  return files
}

function gzipBytes(contents: string | Uint8Array): number {
  return gzipSync(contents).byteLength
}

function attribute(tag: string, name: string): string | undefined {
  return tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1]
}

it('tracks the download size of the game route and client bundle', async () => {
  const ctx = useTestContext()
  const outputDir = ctx.nuxt?.options.nitro?.output?.dir ?? join(rootDir, '.output')
  const publicDir = join(outputDir, 'public')
  const read = (file: string) => readFileSync(join(publicDir, file))
  const rawBytes = (files: string[]) => files.reduce((total, file) => total + read(file).byteLength, 0)
  const gzipFiles = (files: string[]) => files.reduce((total, file) => total + gzipBytes(read(file)), 0)

  const allFiles = listFiles(publicDir)
  const nuxtFiles = allFiles.filter((file) => file.startsWith('_nuxt/'))
  const clientJs = nuxtFiles.filter((file) => file.endsWith('.js'))
  const clientCss = nuxtFiles.filter((file) => file.endsWith('.css'))
  // Game assets (textures, future models/audio, favicon) live in public/; exclude site
  // HTML, prerender payloads, licence texts and the _nuxt bundle measured above.
  const staticAssets = allFiles.filter((file) =>
    !file.startsWith('_nuxt/')
    && !file.startsWith('licenses/')
    && !file.endsWith('.html')
    && !file.endsWith('_payload.json')
    // Cloudflare metadata is consumed by the host, not downloaded as a site asset.
    && file !== '_headers',
  )

  const playHtml = String(await $fetch('/play'))
  const playJs = new Set<string>()
  const playCss = new Set<string>()
  for (const [tag] of playHtml.matchAll(/<(?:script|link)\b[^>]*>/g)) {
    const rel = attribute(tag, 'rel')
    if (tag.startsWith('<script') && attribute(tag, 'type') === 'module' && attribute(tag, 'src')) {
      playJs.add(attribute(tag, 'src')!.replace(/^\//, ''))
    } else if (rel === 'modulepreload' && attribute(tag, 'href')) {
      playJs.add(attribute(tag, 'href')!.replace(/^\//, ''))
    } else if (rel === 'stylesheet' && attribute(tag, 'href')) {
      playCss.add(attribute(tag, 'href')!.replace(/^\//, ''))
    }
  }

  const report = {
    clientJs: {
      files: clientJs.length,
      rawBytes: rawBytes(clientJs),
      gzipBytes: gzipFiles(clientJs),
    },
    clientCss: {
      files: clientCss.length,
      rawBytes: rawBytes(clientCss),
      gzipBytes: gzipFiles(clientCss),
    },
    staticAssets: {
      files: staticAssets.length,
      rawBytes: rawBytes(staticAssets),
    },
    playInitial: {
      htmlGzipBytes: gzipBytes(playHtml),
      jsFiles: playJs.size,
      jsGzipBytes: gzipFiles([...playJs]),
      cssFiles: playCss.size,
      cssGzipBytes: gzipFiles([...playCss]),
    },
    totalDownload: {
      rawBytes: rawBytes(clientJs) + rawBytes(clientCss) + rawBytes(staticAssets),
      gzipBytes: gzipFiles(clientJs) + gzipFiles(clientCss) + gzipFiles(staticAssets),
    },
  }

  console.info(`[bundle-size] ${JSON.stringify(report)}`)

  // Baselines are measured from the production build. Allow normal builder variance,
  // but fail when a compressed metric grows by more than 10% (10% for raw assets).
  // Shrinking bundles should not fail the snapshot test.
  const baseline = {
    clientCss: { files: 3, gzipBytes: 5482, rawBytes: 20088 },
    clientJs: { files: 22, gzipBytes: 408356, rawBytes: 1376884 },
    playInitial: { cssFiles: 1, cssGzipBytes: 3834, htmlGzipBytes: 1201, jsFiles: 6, jsGzipBytes: 101791 },
    staticAssets: { files: 13, rawBytes: 1027934 },
    totalDownload: { gzipBytes: 615036, rawBytes: 2432159 },
  }
  const growthLimit = (baseline: number, percent = 0.10) => Math.max(
    2048,
    Math.ceil(baseline * percent),
  )
  const expectSize = (name: string, actual: number, expected: number, limit = growthLimit(expected)) => {
    const growth = Math.max(0, actual - expected)
    expect(growth, `${name}: ${actual} bytes (baseline ${expected}, allowed growth ${limit})`).toBeLessThanOrEqual(limit)
  }

  expect(report.clientCss.files).toBe(baseline.clientCss.files)
  expectSize('clientCss.gzipBytes', report.clientCss.gzipBytes, baseline.clientCss.gzipBytes)
  expectSize('clientCss.rawBytes', report.clientCss.rawBytes, baseline.clientCss.rawBytes, growthLimit(baseline.clientCss.rawBytes, 0.1))

  expect(report.clientJs.files).toBe(baseline.clientJs.files)
  expectSize('clientJs.gzipBytes', report.clientJs.gzipBytes, baseline.clientJs.gzipBytes)
  expectSize('clientJs.rawBytes', report.clientJs.rawBytes, baseline.clientJs.rawBytes, growthLimit(baseline.clientJs.rawBytes, 0.1))

  expect(report.playInitial.cssFiles).toBe(baseline.playInitial.cssFiles)
  expect(report.playInitial.jsFiles).toBe(baseline.playInitial.jsFiles)
  expectSize('playInitial.cssGzipBytes', report.playInitial.cssGzipBytes, baseline.playInitial.cssGzipBytes)
  expectSize('playInitial.htmlGzipBytes', report.playInitial.htmlGzipBytes, baseline.playInitial.htmlGzipBytes)
  expectSize('playInitial.jsGzipBytes', report.playInitial.jsGzipBytes, baseline.playInitial.jsGzipBytes)

  expect(report.staticAssets.files).toBe(baseline.staticAssets.files)
  expectSize('staticAssets.rawBytes', report.staticAssets.rawBytes, baseline.staticAssets.rawBytes, growthLimit(baseline.staticAssets.rawBytes, 0.1))

  // Compression of the large binary GLB varies slightly between zlib builds.
  const totalGzipSlack = growthLimit(baseline.totalDownload.gzipBytes)
  expectSize('totalDownload.gzipBytes', report.totalDownload.gzipBytes, baseline.totalDownload.gzipBytes, totalGzipSlack)
  expectSize('totalDownload.rawBytes', report.totalDownload.rawBytes, baseline.totalDownload.rawBytes, growthLimit(baseline.totalDownload.rawBytes, 0.1))
})

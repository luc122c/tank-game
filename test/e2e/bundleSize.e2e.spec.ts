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
    && !file.endsWith('_payload.json'),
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

  expect(report).toMatchInlineSnapshot(`
    {
      "clientCss": {
        "files": 3,
        "gzipBytes": 5154,
        "rawBytes": 18157,
      },
      "clientJs": {
        "files": 21,
        "gzipBytes": 398876,
        "rawBytes": 1331875,
      },
      "playInitial": {
        "cssFiles": 1,
        "cssGzipBytes": 3506,
        "htmlGzipBytes": 862,
        "jsFiles": 5,
        "jsGzipBytes": 128176,
      },
      "staticAssets": {
        "files": 4,
        "rawBytes": 69169,
      },
      "totalDownload": {
        "gzipBytes": 473051,
        "rawBytes": 1419201,
      },
    }
  `)
})

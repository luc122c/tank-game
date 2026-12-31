import { z } from 'zod'
import { resolveUmamiScriptUrl } from './app/utils/umamiScriptUrl'

const withoutDebugPages = {
  // Debug pages are dev-only: keep /debug/** out of production/test route scans so no chunks ship.
  pages: { pattern: ['**/*.vue', '!debug/**'] },
}
const publicConfigString = () => z.string().default('')
const optionalUrl = z.url().or(z.literal(''))
const appEnvironment = z.enum(['production', 'staging', 'preview', 'development']).default('production')

// Nuxt's compact runtime-config validator checks types/enums but not format refinements,
// so validate the URL before the build starts and disable analytics for malformed values.
const resolvedUmamiScriptUrl = resolveUmamiScriptUrl(process.env.NUXT_PUBLIC_UMAMI_SCRIPT_URL)
if (resolvedUmamiScriptUrl.warning) console.warn(resolvedUmamiScriptUrl.warning)
process.env.NUXT_PUBLIC_UMAMI_SCRIPT_URL = resolvedUmamiScriptUrl.url

const PWA_INJECTED_GLOBS = new Set(['**/_payload.json', '_nuxt/builds/**/*.json'])

export default defineNuxtConfig({
  routeRules: {
    '/play': { ssr: false },
  },
  hooks: {
    // @vite-pwa/nuxt injects these globs even though our globPatterns already cover
    // JSON and globIgnores excludes build metadata; removing them avoids false warnings.
    'pwa:beforeBuildServiceWorker': (options) => {
      const generateSW = (options as { generateSW?: { globPatterns?: string[] } }).generateSW
      if (generateSW?.globPatterns) {
        generateSW.globPatterns = generateSW.globPatterns.filter((pattern) => !PWA_INJECTED_GLOBS.has(pattern))
      }
    },
  },
  compatibilityDate: '2026-12-28',
  // 8265 spells TANK on a phone keypad (T=8, A=2, N=6, K=5).
  devServer: { port: 8265 },
  nitro: {
    cloudflare: { deployConfig: false },
    prerender: {
      crawlLinks: true,
      routes: ['/', '/how-to-play', '/credits', '/privacy'],
    },
  },
  modules: ['@vueuse/nuxt', '@nuxt/test-utils/module', 'nuxt-skew-protection', '@vite-pwa/nuxt'],
  skewProtection: {
    updateStrategy: 'polling',
    reloadStrategy: 'prompt',
    cookie: false,
    storage: {
      driver: 'fs-lite',
      base: 'node_modules/.cache/nuxt-seo/skew-protection',
    },
  },
  pwa: {
    disable: false,
    strategies: 'generateSW',
    registerType: 'prompt',
    injectRegister: 'auto',
    devOptions: { enabled: false },
    maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
    manifest: {
      id: '/',
      name: 'tank-game',
      short_name: 'tank-game',
      description: 'An original browser tank game: a four-tank PvE squad fights through a city arena.',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      orientation: 'landscape',
      theme_color: '#ff8008',
      background_color: '#191919',
      icons: [
        { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
    generateSW: {
      // Keep old game chunks and the Nuxt build manifest network-current.
      skipWaiting: false,
      clientsClaim: false,
      navigateFallback: '/',
      navigateFallbackAllowlist: [/^\/$/, /^\/play$/, /^\/how-to-play$/, /^\/credits$/, /^\/privacy$/],
      navigateFallbackDenylist: [/^\/(_nuxt|models|textures|icons|licenses|sw\.js|manifest\.webmanifest)/],
      globPatterns: ['**/*.{html,js,css,webp,glb,svg,png,ico,txt,md,json}'],
      globStrict: false,
      globIgnores: [
        '**/_headers',
        '**/_nuxt/builds/**',
        '**/debug/**',
        '**/*.map',
      ],
      manifestTransforms: [
        async (entries) => {
          const seen = new Set<string>()
          const manifest = entries.filter((entry) => {
            const url = entry.url.replace(/^\//, '')
            if (seen.has(url)) return false
            seen.add(url)
            return !url.startsWith('_nuxt/builds/')
              && url !== '_nuxt-skew-sw.js'
              && url !== 'sw.js'
              && !/^models\/.*\?.*$/.test(url)
              && !/^textures\/.*\?.*$/.test(url)
          })
          return { manifest }
        },
      ],
      runtimeCaching: [
        {
          urlPattern: /^https?:\/\/[^/]+\/models\/[^?]+$/,
          handler: 'CacheFirst',
          options: {
            cacheName: 'tank-game-models',
            expiration: { maxEntries: 30, maxAgeSeconds: 30 * 24 * 60 * 60 },
          },
        },
        {
          urlPattern: /^https?:\/\/[^/]+\/textures\/[^?]+$/,
          handler: 'CacheFirst',
          options: {
            cacheName: 'tank-game-textures',
            expiration: { maxEntries: 30, maxAgeSeconds: 30 * 24 * 60 * 60 },
          },
        },
      ],
    },
  },
  $production: withoutDebugPages,
  $test: {
    ...withoutDebugPages,
    pwa: { disable: true },
    skewProtection: {
      // Keep test builds deterministic: never restore previous releases into the measured output,
      // and isolate each test worker's build history from the production cache.
      bundleAssets: false,
      storage: {
        driver: 'fs-lite',
        base: `node_modules/.cache/nuxt-seo/skew-protection-test-${process.pid}`,
      },
    },
  },
  css: ['~/assets/css/main.css'],
  devtools: { enabled: true },
  runtimeConfig: {
    public: {
      umamiScriptUrl: optionalUrl.default(''),
      umamiWebsiteId: publicConfigString(),
      umamiDomains: publicConfigString(),
      appRelease: publicConfigString(),
      appEnvironment,
    },
  },
})

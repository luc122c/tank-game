import { z } from 'zod'

const withoutDebugPages = {
  // Debug pages are dev-only: keep /debug/** out of production/test route scans so no chunks ship.
  pages: { pattern: ['**/*.vue', '!debug/**'] },
}
const publicConfigString = () => z.string().default('')
const optionalUrl = z.string().url().or(z.literal(''))
const appEnvironment = z.enum(['production', 'staging', 'preview', 'development']).default('production')

// Nuxt's compact runtime-config validator checks types/enums but not format refinements,
// so validate the URL refinement before the build starts.
if (!optionalUrl.safeParse(process.env.NUXT_PUBLIC_UMAMI_SCRIPT_URL ?? '').success) {
  throw new Error('NUXT_PUBLIC_UMAMI_SCRIPT_URL must be a valid URL (for example https://analytics.example.com/script.js) or empty.')
}

export default defineNuxtConfig({
  compatibilityDate: '2026-12-28',
  modules: ['@vueuse/nuxt', '@nuxt/test-utils/module'],
  $production: withoutDebugPages,
  $test: withoutDebugPages,
  css: ['~/assets/css/main.css'],
  devtools: { enabled: false },
  runtimeConfig: {
    public: {
      umamiScriptUrl: optionalUrl.default(''),
      umamiWebsiteId: publicConfigString(),
      umamiDomains: publicConfigString(),
      appRelease: publicConfigString(),
      appEnvironment,
    },
  },
  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      title: 'tank-game',
      viewport: 'width=device-width, initial-scale=1, viewport-fit=cover',
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
      ],
      meta: [
        { name: 'description', content: 'An original browser tank game: a four-tank PvE squad fights through a city arena.' },
      ],
    },
  },
})

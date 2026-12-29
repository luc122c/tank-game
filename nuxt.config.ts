import { z } from 'zod'

const withoutDebugPages = {
  // Debug pages are dev-only: keep /debug/** out of production/test route scans so no chunks ship.
  pages: { pattern: ['**/*.vue', '!debug/**'] },
}
const publicConfigString = () => z.string().default('')
const optionalUrl = z.url().or(z.literal(''))
const appEnvironment = z.enum(['production', 'staging', 'preview', 'development']).default('production')
const UMAMI_CLOUD_SCRIPT_URL = 'https://cloud.umami.is/script.js'

// Nuxt's compact runtime-config validator checks types/enums but not format refinements,
// so validate the URL refinement before the build starts and fall back to Umami Cloud.
const configuredUmamiScriptUrl = process.env.NUXT_PUBLIC_UMAMI_SCRIPT_URL ?? ''
if (!optionalUrl.safeParse(configuredUmamiScriptUrl).success) {
  console.warn(`NUXT_PUBLIC_UMAMI_SCRIPT_URL is not a valid URL; falling back to ${UMAMI_CLOUD_SCRIPT_URL}.`)
  process.env.NUXT_PUBLIC_UMAMI_SCRIPT_URL = UMAMI_CLOUD_SCRIPT_URL
}

export default defineNuxtConfig({
  compatibilityDate: '2026-12-28',
  modules: ['@vueuse/nuxt', '@nuxt/test-utils/module'],
  $production: withoutDebugPages,
  $test: withoutDebugPages,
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

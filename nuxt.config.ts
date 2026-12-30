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

export default defineNuxtConfig({
  compatibilityDate: '2026-12-28',
  devServer: { port: 3000 },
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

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
  // 8265 spells TANK on a phone keypad (T=8, A=2, N=6, K=5).
  devServer: { port: 8265 },
  // Workers Builds sets WORKERS_CI, which otherwise makes Nitro write a redirected
  // .output/server/wrangler.json without a `previews` block. This is an assets-only
  // static site, so Wrangler must always use the root wrangler.jsonc.
  nitro: { cloudflare: { deployConfig: false } },
  modules: ['@vueuse/nuxt', '@nuxt/test-utils/module', 'nuxt-skew-protection'],
  skewProtection: {
    updateStrategy: 'polling',
    reloadStrategy: 'prompt',
    cookie: false,
    storage: {
      driver: 'fs-lite',
      base: 'node_modules/.cache/nuxt-seo/skew-protection',
    },
  },
  $production: withoutDebugPages,
  $test: {
    ...withoutDebugPages,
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

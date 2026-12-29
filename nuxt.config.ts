const withoutDebugPages = {
  // Debug pages are dev-only: keep /debug/** out of production/test route scans so no chunks ship.
  pages: { pattern: ['**/*.vue', '!debug/**'] },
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
      umamiScriptUrl: '',
      umamiWebsiteId: '',
      umamiDomains: '',
      appRelease: '',
      appEnvironment: '',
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

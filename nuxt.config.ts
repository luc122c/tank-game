export default defineNuxtConfig({
  compatibilityDate: '2026-12-28',
  modules: ['@vueuse/nuxt', '@nuxt/test-utils/module'],
  css: ['~/assets/css/main.css'],
  devtools: { enabled: false },
  runtimeConfig: {
    public: {
      umamiScriptUrl: '',
      umamiWebsiteId: '',
      umamiDomains: '',
      glitchtipDsn: '',
      appRelease: '',
      appEnvironment: '',
    },
  },
  vite: {
    build: {
      sourcemap: process.env.NUXT_BUILD_SOURCEMAP === 'true' ? 'hidden' : false,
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

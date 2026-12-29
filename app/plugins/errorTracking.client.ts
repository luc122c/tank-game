import { initErrorTracking } from '~/utils/errorTracking'

export default defineNuxtPlugin((nuxtApp) => {
  const config = useRuntimeConfig()
  const publicConfig = (config.public ?? {}) as Record<string, unknown>
  initErrorTracking(nuxtApp.vueApp, {
    dsn: typeof publicConfig.glitchtipDsn === 'string' ? publicConfig.glitchtipDsn : undefined,
    environment: typeof publicConfig.appEnvironment === 'string' ? publicConfig.appEnvironment : undefined,
    release: typeof publicConfig.appRelease === 'string' ? publicConfig.appRelease : undefined,
  })
})

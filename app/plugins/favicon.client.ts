import { syncFavicon } from '~/utils/favicon'

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.hook('app:mounted', () => {
    syncFavicon(document)
  })
})

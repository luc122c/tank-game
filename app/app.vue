<script setup lang="ts">
import PwaUpdateNotice from '~/components/PwaUpdateNotice.vue'
import { usePwaUpdate } from '~/composables/usePwaUpdate'
import { scrubUmamiPayload } from '~/utils/errorTracking'

const runInProgress = useState<boolean>('tank-game:run-in-progress', () => false)
const pwaUpdate = usePwaUpdate({ runInProgress })

useSeoMeta({
  title: 'tank-game',
  description: 'An original browser tank game: a four-tank PvE squad fights through a city arena.',
})

useHead({
  htmlAttrs: { lang: 'en' },
  link: [
    { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
    { rel: 'manifest', href: '/manifest.webmanifest' },
    { rel: 'apple-touch-icon', href: '/icons/apple-touch-icon.png' },
  ],
  meta: [{ name: 'theme-color', content: '#ff8008' }],
})

const config = useRuntimeConfig()
const publicConfig = (config.public ?? {}) as Record<string, unknown>
const umamiScriptUrl = typeof publicConfig.umamiScriptUrl === 'string' ? publicConfig.umamiScriptUrl : ''
const umamiWebsiteId = typeof publicConfig.umamiWebsiteId === 'string' ? publicConfig.umamiWebsiteId : ''
const umamiDomains = typeof publicConfig.umamiDomains === 'string' ? publicConfig.umamiDomains : ''
const appRelease = typeof publicConfig.appRelease === 'string' ? publicConfig.appRelease : ''
const appEnvironment = typeof publicConfig.appEnvironment === 'string' ? publicConfig.appEnvironment : ''

if (!import.meta.dev && umamiScriptUrl && umamiWebsiteId) {
  const scriptAttributes: Record<string, unknown> = {
    src: umamiScriptUrl,
    defer: true,
    'data-website-id': umamiWebsiteId,
    'data-errors': 'true',
    'data-before-send': 'umamiBeforeSend',
  }
  if (umamiDomains) scriptAttributes['data-domains'] = umamiDomains
  if (appRelease) scriptAttributes['data-release'] = appRelease
  if (appEnvironment) scriptAttributes['data-environment'] = appEnvironment
  useHead({
    script: [
      {
        key: 'umami-before-send',
        innerHTML: `window.umamiBeforeSend=${scrubUmamiPayload.toString()}`,
        tagPriority: 'critical',
      },
      scriptAttributes as never,
    ],
  })
}
</script>

<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
  <PwaUpdateNotice
    :visible="pwaUpdate.visible.value"
    :run-in-progress="runInProgress"
    :on-later="pwaUpdate.later"
    :on-update="pwaUpdate.applyUpdate"
  />
</template>

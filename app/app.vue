<script setup lang="ts">
import { scrubUmamiPayload } from '~/utils/errorTracking'

useSeoMeta({
  title: 'tank-game',
  description: 'An original browser tank game: a four-tank PvE squad fights through a city arena.',
})

useHead({
  htmlAttrs: { lang: 'en' },
  link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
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
</template>

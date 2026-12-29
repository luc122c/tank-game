<script setup lang="ts">
const config = useRuntimeConfig()
const publicConfig = (config.public ?? {}) as Record<string, unknown>
const umamiScriptUrl = typeof publicConfig.umamiScriptUrl === 'string' ? publicConfig.umamiScriptUrl : ''
const umamiWebsiteId = typeof publicConfig.umamiWebsiteId === 'string' ? publicConfig.umamiWebsiteId : ''
const umamiDomains = typeof publicConfig.umamiDomains === 'string' ? publicConfig.umamiDomains : ''

if (!import.meta.dev && umamiScriptUrl && umamiWebsiteId) {
  const scriptAttributes: Record<string, unknown> = {
    src: umamiScriptUrl,
    defer: true,
    'data-website-id': umamiWebsiteId,
  }
  if (umamiDomains) scriptAttributes['data-domains'] = umamiDomains
  useHead({
    script: [scriptAttributes as never],
  })
}
</script>

<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>

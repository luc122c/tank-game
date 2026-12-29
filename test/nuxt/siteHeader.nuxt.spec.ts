import { expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import SiteHeader from '~/components/site/SiteHeader.vue'

it('shows main navigation and keeps debug links out of non-dev builds', async () => {
  const page = await mountSuspended(SiteHeader)
  for (const href of ['/play', '/how-to-play', '/credits']) {
    expect(page.find(`a[href="${href}"]`).exists(), href).toBe(true)
  }
  expect(page.find('a[href="/licences"]').exists()).toBe(false)
  // Vitest's Nuxt build is not a dev server, so import.meta.dev is false here.
  expect(page.find('a[href="/debug/models"]').exists()).toBe(false)
})

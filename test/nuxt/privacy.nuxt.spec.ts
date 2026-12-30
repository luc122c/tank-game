import { expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import Privacy from '~/pages/privacy.vue'
import SiteFooter from '~/components/site/SiteFooter.vue'

it('renders the privacy page with local-only, analytics, error-report, hosting and no-tracking sections', async () => {
  const page = await mountSuspended(Privacy)
  const text = page.text()
  expect(text).toMatch(/Privacy/)
  expect(text).toMatch(/localStorage/)
  expect(text).toMatch(/Umami/)
  expect(text).toMatch(/cookieless/i)
  expect(text).toMatch(/run_started/)
  expect(text).toMatch(/game_load_failed/)
  expect(text).not.toMatch(/GlitchTip/)
  expect(text).toMatch(/stack trace/i)
  expect(text).toMatch(/game-load/)
  expect(text).toMatch(/error/i)
  expect(text).toMatch(/Cloudflare Workers/)
  expect(text).toMatch(/service worker/i)
  expect(text).toMatch(/PWA cache|offline cache/i)
  expect(text).toMatch(/Umami scripts.*not added|not added to the offline cache/i)
  expect(text).toMatch(/PWA cache|offline cache/i)
  expect(text).toMatch(/Umami scripts.*not added|not added to the offline cache/i)
  expect(text).toMatch(/cookieless|no cookie/i)
  expect(text).toMatch(/Hosting and services/i)
  expect(text).toMatch(/self-hosted/i)
  expect(text).toMatch(/no accounts/i)
  expect(text).toMatch(/session replay/i)
  expect(text).toMatch(/Retention and contact/i)
  expect(text).not.toMatch(/GDPR compliant|legally binding certification/i)
})

it('links to the privacy page from the footer', async () => {
  const footer = await mountSuspended(SiteFooter)
  const link = footer.find('a[href="/privacy"]')
  expect(link.exists()).toBe(true)
  expect(link.text()).toMatch(/Privacy/)
})

import { expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import TouchControls from '~/components/game/TouchControls.vue'
import { TOUCH_ARROW_PATH } from '~/data/touchIcons'

it('renders arrow icons with accessible direction labels on the D-pad', async () => {
  const page = await mountSuspended(TouchControls, { props: { scheme: 'buttons' } })
  for (const [selector, label] of [
    ['.touch-forward', 'Forward'],
    ['.touch-left', 'Left'],
    ['.touch-right', 'Right'],
    ['.touch-reverse', 'Reverse'],
  ] as const) {
    const button = page.find(selector)
    expect(button.attributes('aria-label')).toBe(label)
    expect(button.text()).not.toContain(label)
    expect(button.find('svg path').attributes('d')).toBe(TOUCH_ARROW_PATH)
    expect(button.find('svg').attributes('aria-hidden')).toBe('true')
  }
})

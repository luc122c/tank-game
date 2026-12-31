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

it('supports Enter and Space held activation for touch controls', async () => {
  const page = await mountSuspended(TouchControls, { props: { scheme: 'buttons' } })
  const forward = page.get('button[aria-label="Forward"]')
  const fire = page.get('button[aria-label="Fire"]')

  await forward.trigger('keydown', { key: 'Enter' })
  await forward.trigger('keyup', { key: 'Enter' })
  await fire.trigger('keydown', { key: ' ' })
  await fire.trigger('keyup', { key: ' ' })

  expect(page.emitted('touch')).toEqual([
    ['forward', true],
    ['forward', false],
    ['fire', true],
    ['fire', false],
  ])
})

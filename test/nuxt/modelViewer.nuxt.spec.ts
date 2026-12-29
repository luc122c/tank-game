import { expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import ModelViewer from '~/components/game/ModelViewer.client.vue'

it('renders a selectable model guide and updates the active model description', async () => {
  const page = await mountSuspended(ModelViewer, {
    props: { modelIds: ['skitter', 'perch', 'pickup-rotary'] },
  })
  expect(page.find('canvas').exists()).toBe(true)
  expect(page.text()).toContain('Skitter')
  expect(page.text()).toContain('crawler')
  const perch = page.findAll('button').find((button) => button.text() === 'Perch')
  expect(perch).toBeTruthy()
  expect(perch!.attributes('aria-pressed')).toBe('false')

  await perch!.trigger('click')
  expect(perch!.attributes('aria-pressed')).toBe('true')
  expect(page.text()).toContain('hovering sentry')
  expect(page.text()).toContain('Perch')
})

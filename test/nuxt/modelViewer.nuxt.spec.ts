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

it('shows a wireframe toggle when enabled and flips its state', async () => {
  const hidden = await mountSuspended(ModelViewer, { props: { modelIds: ['skitter'] } })
  expect(hidden.text()).not.toContain('Wireframe:')
  hidden.unmount()

  const page = await mountSuspended(ModelViewer, {
    props: { modelIds: ['skitter', 'perch'], wireframeToggle: true },
  })
  const toggle = () => page.findAll('button').find((button) => button.text().startsWith('Wireframe:'))!
  expect(toggle().text()).toBe('Wireframe: Off')
  expect(toggle().attributes('aria-pressed')).toBe('false')
  await toggle().trigger('click')
  expect(toggle().text()).toBe('Wireframe: On')
  expect(toggle().attributes('aria-pressed')).toBe('true')
  await toggle().trigger('click')
  expect(toggle().text()).toBe('Wireframe: Off')
})

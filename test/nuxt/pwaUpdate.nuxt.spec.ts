import { expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import PwaUpdateNotice from '~/components/PwaUpdateNotice.vue'

it('shows one accessible update notice with Update and Later actions', async () => {
  const onUpdate = vi.fn()
  const onLater = vi.fn()
  const page = await mountSuspended(PwaUpdateNotice, {
    props: { visible: true, onUpdate, onLater },
  })
  expect(page.text()).toContain('A new version is available.')
  expect(page.find('[role="status"]').exists()).toBe(true)

  await page.findAll('button').find((button) => button.text() === 'Later')!.trigger('click')
  expect(onLater).toHaveBeenCalledTimes(1)
  await page.findAll('button').find((button) => button.text() === 'Update')!.trigger('click')
  expect(onUpdate).toHaveBeenCalledTimes(1)
})

it('does not render any update controls when hidden', async () => {
  const onUpdate = vi.fn()
  const page = await mountSuspended(PwaUpdateNotice, {
    props: { visible: false, onUpdate, onLater: vi.fn() },
  })
  expect(page.find('[role="status"]').exists()).toBe(false)
  expect(page.findAll('button')).toHaveLength(0)
})

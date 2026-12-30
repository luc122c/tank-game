import { expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import PwaUpdateNotice from '~/components/PwaUpdateNotice.vue'

it('shows one accessible update notice with Update and Later actions', async () => {
  const onUpdate = vi.fn()
  const onLater = vi.fn()
  const page = await mountSuspended(PwaUpdateNotice, {
    props: { visible: true, runInProgress: false, onUpdate, onLater },
  })
  expect(page.text()).toContain('A new version is available.')
  expect(page.find('[role="status"]').exists()).toBe(true)

  await page.findAll('button').find((button) => button.text() === 'Later')!.trigger('click')
  expect(onLater).toHaveBeenCalledTimes(1)
  await page.findAll('button').find((button) => button.text() === 'Update')!.trigger('click')
  expect(onUpdate).toHaveBeenCalledTimes(1)
})

it('requires confirmation before update when a run is in progress', async () => {
  const confirm = vi.fn(() => false)
  Object.defineProperty(window, 'confirm', { configurable: true, writable: true, value: confirm })
  const onUpdate = vi.fn()
  const page = await mountSuspended(PwaUpdateNotice, {
    props: { visible: true, runInProgress: true, onUpdate, onLater: vi.fn() },
  })

  await page.findAll('button').find((button) => button.text() === 'Update')!.trigger('click')
  expect(confirm).toHaveBeenCalledWith('Update now? Your current run will be lost.')
  expect(onUpdate).not.toHaveBeenCalled()

  confirm.mockReturnValue(true)
  await page.findAll('button').find((button) => button.text() === 'Update')!.trigger('click')
  expect(onUpdate).toHaveBeenCalledTimes(1)
  delete (window as unknown as { confirm?: unknown }).confirm
})

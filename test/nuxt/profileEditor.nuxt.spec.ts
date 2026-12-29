import { beforeEach, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import ProfileEditor from '~/components/game/ProfileEditor.vue'

beforeEach(() => {
  localStorage.clear()
})

it('offers only preset pickers (no textbox) and persists callsign and avatar choices', async () => {
  const page = await mountSuspended(ProfileEditor)
  expect(page.find('input, textarea').exists()).toBe(false)

  const gunner = page.findAll('button').find(button => button.text() === 'Gunner')
  expect(gunner).toBeTruthy()
  expect(gunner!.attributes('aria-pressed')).toBe('false')
  await gunner!.trigger('click')
  expect(gunner!.attributes('aria-pressed')).toBe('true')

  const gear = page.findAll('button').find(button => button.attributes('aria-label') === 'Gear')
  expect(gear).toBeTruthy()
  expect(gear!.text()).toBe('')
  expect(gear!.attributes('aria-pressed')).toBe('false')
  await gear!.trigger('click')
  expect(gear!.attributes('aria-pressed')).toBe('true')

  const stored = JSON.parse(localStorage.getItem('tank-game:v1:profile') ?? 'null')
  expect(stored).toMatchObject({
    schemaVersion: 1,
    name: { kind: 'preset', nameId: 'gunner' },
    avatar: { kind: 'preset', presetId: 'gear' },
  })

  const selectedAvatar = gear!.find('[role="img"]')
  expect(selectedAvatar.exists()).toBe(true)
  expect(selectedAvatar.attributes('aria-label')).toMatch(/gear/i)
  expect(page.text()).toContain('Gunner')
})

it('recovers from corrupt stored profile data with the default preset profile', async () => {
  localStorage.setItem('tank-game:v1:profile', '{broken')
  const page = await mountSuspended(ProfileEditor)
  expect(page.text()).toContain('Captain')
  expect(page.find('input, textarea').exists()).toBe(false)
})

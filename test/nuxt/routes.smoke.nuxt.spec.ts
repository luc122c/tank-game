import { expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import Index from '~/pages/index.vue'
import Play from '~/pages/play.vue'
import HowToPlay from '~/pages/how-to-play.vue'
import DebugModels from '~/pages/debug/models.vue'
import Credits from '~/pages/credits.vue'
import Licences from '~/pages/licences.vue'

it('renders the landing page heading', async () => {
  const page = await mountSuspended(Index)
  expect(page.get('h1').text()).toMatch(/tank/i)
})

it.each([
  ['play', Play, /play/i],
  ['how to play', HowToPlay, /how to play/i],
  ['debug models', DebugModels, /model gallery/i],
  ['credits', Credits, /credits/i],
  ['licences', Licences, /licences/i],
])('renders the %s page heading', async (_name, Page, heading) => {
  const page = await mountSuspended(Page)
  expect(page.get('h1').text()).toMatch(heading)
})

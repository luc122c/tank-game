import { beforeEach, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import ScoreBoard from '~/components/game/ScoreBoard.vue'
import ResultsOverlay from '~/components/game/ResultsOverlay.vue'
import PauseOverlay from '~/components/game/PauseOverlay.vue'
import StartOverlay from '~/components/game/StartOverlay.vue'
import TouchControls from '~/components/game/TouchControls.vue'
import Index from '~/pages/index.vue'
import type { RunResult, ScoreBook } from '~/game/storage/scoreBook'

const winningRun: RunResult = {
  id: 'win',
  levelId: 'city',
  mode: 'pve',
  rulesVersion: '1',
  outcome: 'win',
  score: 4500,
  phaseReached: 'boss',
  kills: 100,
  durationMs: 125_000,
  deaths: 1,
  allyDeaths: 2,
  createdAt: '2026-12-29T00:00:00.000Z',
  alias: 'Gunner',
  avatar: { kind: 'preset', presetId: 'gear' },
}

const losingRun: RunResult = {
  ...winningRun,
  id: 'lose',
  outcome: 'run-over',
  score: 320,
  phaseReached: 'swarm',
  kills: 12,
  durationMs: 90_000,
  deaths: 0,
  allyDeaths: 0,
  alias: 'Captain',
  avatar: { kind: 'preset', presetId: 'bolt' },
}

beforeEach(() => {
  localStorage.clear()
})

it('ScoreBoard renders rank, avatar, callsign, score, outcome and phase/time, with an empty state', async () => {
  const page = await mountSuspended(ScoreBoard, {
    props: { results: [winningRun, losingRun], title: 'Top scores' },
  })
  expect(page.text()).toContain('#1')
  expect(page.text()).toContain('Gunner')
  expect(page.text()).toContain('4500')
  expect(page.text()).toContain('Win')
  expect(page.text()).toContain('2:05')
  expect(page.text()).toContain('boss')
  expect(page.text()).toContain('#2')
  expect(page.text()).toContain('Captain')
  expect(page.text()).toContain('Run Over')
  expect(page.find('[role="img"][aria-label="Gear avatar"]').exists()).toBe(true)
  expect(page.findAll('li')).toHaveLength(2)

  const empty = await mountSuspended(ScoreBoard, { props: { results: [] } })
  expect(empty.text()).toContain('No runs yet')
  expect(empty.find('li').exists()).toBe(false)
})

it('ResultsOverlay renders all result fields including wingmen down, emits retry/home and shows the score board', async () => {
  const page = await mountSuspended(ResultsOverlay, {
    props: {
      result: winningRun,
      personalBest: true,
      rank: 1,
      topResults: [winningRun, losingRun],
    },
  })
  const text = page.text()
  expect(text).toContain('WIN')
  expect(text).toContain('Gunner')
  expect(text).toContain('4500')
  expect(text).toContain('boss')
  expect(text).toContain('Kills')
  expect(text).toContain('100')
  expect(text).toContain('2:05')
  expect(text).toContain('Deaths')
  expect(text).toContain('Wingmen down: 2')
  expect(text).toContain('NEW BEST')
  expect(page.find('[role="img"][aria-label="Gear avatar"]').exists()).toBe(true)
  expect(page.text()).toContain('Top scores')
  expect(page.findAll('.score-row')).toHaveLength(2)

  await page.findAll('button').find((button) => button.text() === 'Retry')!.trigger('click')
  await page.findAll('button').find((button) => button.text() === 'Home')!.trigger('click')
  expect(page.emitted('retry')).toHaveLength(1)
  expect(page.emitted('home')).toHaveLength(1)

  const runOver = await mountSuspended(ResultsOverlay, {
    props: { result: losingRun, personalBest: false, rank: 2, topResults: [winningRun, losingRun] },
  })
  expect(runOver.text()).toContain('RUN OVER')
  expect(runOver.text()).not.toContain('NEW BEST')
  expect(runOver.text()).toContain('Wingmen down: 0')
})

it('PauseOverlay emits resume/restart/quit, updates persisted settings and exposes the profile editor', async () => {
  const page = await mountSuspended(PauseOverlay)
  expect(page.text()).toContain('Profile')
  expect(page.text()).toContain('Callsign')
  expect(page.find('input[type="text"], textarea').exists()).toBe(false)
  expect(page.findAll('button').find((button) => button.text() === 'Low')).toBeTruthy()
  await page.findAll('button').find((button) => button.text() === 'Low')!.trigger('click')
  await page.findAll('button').find((button) => button.text() === 'Reduced motion: Off')!.trigger('click')
  const stored = JSON.parse(localStorage.getItem('tank-game:v1:settings') ?? 'null')
  expect(stored).toMatchObject({ quality: 'low', reducedMotion: true })
  expect(page.text()).toContain('Reduced motion: On')

  await page.findAll('button').find((button) => button.text() === 'Resume')!.trigger('click')
  await page.findAll('button').find((button) => button.text() === 'Restart')!.trigger('click')
  await page.findAll('button').find((button) => button.text() === 'Quit')!.trigger('click')
  expect(page.emitted('resume')).toHaveLength(1)
  expect(page.emitted('restart')).toHaveLength(1)
  expect(page.emitted('quit')).toHaveLength(1)
})

it('StartOverlay has no text fields, embeds profile, mode/level selectors, top scores and settings and plays', async () => {
  const book: ScoreBook = { schemaVersion: 1, results: [winningRun] }
  localStorage.setItem('tank-game:v1:scores', JSON.stringify(book))
  const onPlay = vi.fn()
  const onHowToPlay = vi.fn()
  const page = await mountSuspended(StartOverlay, {
    props: { bestScore: 4500, onPlay, onHowToPlay },
  })
  expect(page.find('input, textarea').exists()).toBe(false)
  expect(page.text()).toContain('Profile')
  expect(page.text()).toContain('Best local score: 4500')
  expect(page.text()).toContain('Game Mode')
  expect(page.text()).toContain('Level')
  expect(page.text()).toContain('City Block')
  expect(page.text()).toContain('Coming soon')
  expect(page.text()).not.toContain('Sound: On')
  expect(page.find('.start-primary').exists()).toBe(true)
  const primary = page.find('.start-primary')
  const choices = page.find('.choice-section')
  expect(primary.element.compareDocumentPosition(choices.element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

  const buttons = page.findAll('button')
  const pvp = buttons.find((button) => button.text().includes('PvP') && !button.text().includes('Team'))!
  const teamPvp = buttons.find((button) => button.text().includes('Team PvP'))!
  const ruins = buttons.find((button) => button.text().includes('Ruins'))!
  expect(pvp.attributes('disabled')).toBeDefined()
  expect(teamPvp.attributes('disabled')).toBeDefined()
  expect(ruins.attributes('disabled')).toBeDefined()
  expect(pvp.text()).toContain('Coming soon')
  expect(ruins.text()).toContain('Coming soon')

  const topToggle = page.findAll('button').find((button) => button.text() === 'Top scores')!
  await topToggle.trigger('click')
  expect(page.text()).toContain('Hide top scores')
  expect(page.findAll('.score-row')).toHaveLength(1)
  expect(page.text()).toContain('4500')

  await page.findAll('button').find((button) => button.text() === 'Settings')!.trigger('click')
  expect(page.text()).toContain('Sound: On')
  const soundToggle = page.findAll('button').find((button) => button.text() === 'Sound: On')!
  await soundToggle.trigger('click')
  expect(page.text()).toContain('Sound: Off')
  expect(JSON.parse(localStorage.getItem('tank-game:v1:settings') ?? 'null')).toMatchObject({ sfxVolume: 0, musicVolume: 0 })

  await page.findAll('button').find((button) => button.text() === 'Play')!.trigger('click')
  expect(onPlay).toHaveBeenCalledTimes(1)
  await page.find('a[href="/how-to-play"]').trigger('click')
  expect(onHowToPlay).toHaveBeenCalledTimes(1)
})

it('TouchControls emits press and release for D-pad, Fire and Pause including cancel/leave', async () => {
  const page = await mountSuspended(TouchControls, { props: { scheme: 'buttons' } })
  for (const label of ['Forward', 'Reverse', 'Left', 'Right', 'Fire', 'Pause']) {
    expect(page.find(`button[aria-label="${label}"]`).exists()).toBe(true)
  }
  await page.get('button[aria-label="Forward"]').trigger('pointerdown')
  await page.get('button[aria-label="Forward"]').trigger('pointerup')
  await page.get('button[aria-label="Fire"]').trigger('pointerdown')
  await page.get('button[aria-label="Fire"]').trigger('pointercancel')
  await page.get('button[aria-label="Pause"]').trigger('pointerdown')
  await page.get('button[aria-label="Pause"]').trigger('pointerleave')
  expect(page.emitted('touch')).toEqual([
    ['forward', true],
    ['forward', false],
    ['fire', true],
    ['fire', false],
    ['pause', true],
    ['pause', false],
  ])
})

it('landing page shows the local best score and top-10 board with avatar/callsign/score', async () => {
  localStorage.setItem('tank-game:v1:scores', JSON.stringify({ schemaVersion: 1, results: [winningRun, losingRun] }))
  const page = await mountSuspended(Index)
  expect(page.text()).toContain('Best local score: 4500')
  expect(page.text()).toContain('Gunner')
  expect(page.text()).toContain('4500')
  const rows = page.findAll('.score-row')
  expect(rows).toHaveLength(2)
  expect(rows[0]!.text()).toContain('4500')
  expect(rows[0]!.find('[role="img"][aria-label="Gear avatar"]').exists()).toBe(true)
})

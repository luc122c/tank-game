import { expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import GameHud from '~/components/game/GameHud.vue'
import type { HudSnapshot } from '~/game/types'

function makeHud(overrides: Partial<HudSnapshot> = {}): HudSnapshot {
  return {
    score: 3450,
    phaseIndex: 0,
    phaseCount: 3,
    phaseKind: 'swarm',
    phaseLabel: 'Swarm',
    stage: 'playing',
    timerTicks: 1,
    quotaRemaining: 37,
    bossHp: null,
    bossMaxHp: null,
    tankHp: 80,
    tankMaxHp: 100,
    alive: true,
    weapon: 'siege-rocket',
    ammo: 2,
    lockTargetId: null,
    allies: [
      { participantId: 'p1', name: 'Alpha', hp: 70, maxHp: 100, alive: true, respawnTicks: 0 },
      { participantId: 'p2', name: 'Bravo', hp: 0, maxHp: 100, alive: false, respawnTicks: 180 },
      { participantId: 'p3', name: 'Charlie', hp: 100, maxHp: 100, alive: true, respawnTicks: 0 },
    ],
    ...overrides,
  }
}

it('renders score, ceil timer, quota, HP/weapon, profile avatar/callsign and three ally chips', async () => {
  const onPause = vi.fn()
  const page = await mountSuspended(GameHud, {
    props: {
      hud: makeHud(),
      profileName: 'Gunner',
      avatar: { kind: 'preset', presetId: 'gear' },
      onPause,
    },
  })
  const text = page.text()
  expect(text).toContain('Score 3450')
  expect(text).toContain('0:01')
  expect(text).toMatch(/Robots left\s*37/)
  expect(text).toContain('HP 80 / 100')
  expect(text).toContain('Siege Rocket')
  expect(text).toContain('Gunner')
  expect(text).toContain('Alpha')
  expect(text).toContain('Bravo')
  expect(text).toContain('Charlie')
  expect(text).toContain('Respawning 3s')
  expect(page.find('button[aria-label="Pause"]').exists()).toBe(true)
  expect(page.find('[role="img"][aria-label="Gear avatar"]').exists()).toBe(true)
  expect(page.findAll('.ally-chip')).toHaveLength(3)
  expect(page.get('[role="progressbar"][aria-label="Alpha HP"]').attributes('aria-valuenow')).toBe('70')
  expect(page.get('[role="progressbar"][aria-label="Tank health"]').attributes('aria-valuenow')).toBe('80')

  await page.get('button[aria-label="Pause"]').trigger('click')
  expect(onPause).toHaveBeenCalledTimes(1)
})

it('shows full-minute timers and the boss health bar for boss phases', async () => {
  const page = await mountSuspended(GameHud, {
    props: {
      hud: makeHud({
        phaseIndex: 1,
        phaseKind: 'boss',
        phaseLabel: 'Mini-boss',
        timerTicks: 60 * 90,
        quotaRemaining: null,
        bossHp: 1500,
        bossMaxHp: 3000,
        weapon: 'cannon',
        ammo: null,
      }),
      profileName: 'Captain',
      avatar: { kind: 'preset', presetId: 'bolt' },
      onPause: () => {},
    },
  })
  const text = page.text()
  expect(text).toContain('1:30')
  expect(text).toContain('Boss 1500 / 3000')
  expect(text).toContain('Cannon')
  expect(text).toContain('∞')
  expect(text).not.toContain('Robots left')
  const bossBar = page.get('[role="progressbar"][aria-label="Boss health bar"]')
  expect(bossBar.attributes('aria-valuenow')).toBe('50')
})

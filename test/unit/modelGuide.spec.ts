import { expect, it } from 'vitest'
import {
  GUIDE_MODEL_IDS,
  MODEL_CATEGORY_GROUPS,
  MODEL_GUIDE,
  SHOWCASE_MODEL_IDS,
  getModelGuideEntry,
} from '~/data/modelGuide'

it('defines a unique, complete model guide with clear enemy and pickup descriptions', () => {
  expect(MODEL_GUIDE.length).toBeGreaterThanOrEqual(15)
  expect(new Set(SHOWCASE_MODEL_IDS).size).toBe(MODEL_GUIDE.length)
  expect(SHOWCASE_MODEL_IDS).toEqual(MODEL_GUIDE.map((entry) => entry.id))
  for (const id of GUIDE_MODEL_IDS) {
    expect(getModelGuideEntry(id), `missing guide entry ${id}`).toBeTruthy()
  }
  for (const entry of MODEL_GUIDE) {
    expect(entry.name.length).toBeGreaterThan(2)
    expect(entry.categoryLabel.length).toBeGreaterThan(2)
    expect(entry.description.length).toBeGreaterThan(20)
  }
  expect(getModelGuideEntry('perch')?.description).toMatch(/hover/i)
  expect(getModelGuideEntry('skitter')?.description).toMatch(/crawler/i)
  expect(getModelGuideEntry('pickup-rotary')?.description).toMatch(/gatling/i)
  const boss = getModelGuideEntry('boss')!
  expect(boss.name).toMatch(/gantry/i)
  expect(boss.description.toLowerCase()).not.toMatch(/building|tower/)
  expect(getModelGuideEntry('missing')).toBeUndefined()
  expect(MODEL_CATEGORY_GROUPS).toEqual({
    squad: 'Tanks',
    enemy: 'Enemies',
    boss: 'Bosses',
    pickup: 'Pickups',
    projectile: 'Projectiles',
    city: 'Scenery',
  })
})

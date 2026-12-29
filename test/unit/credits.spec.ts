import { expect, it } from 'vitest'
import { CREDITS } from '~/data/credits'
import { validateCredits } from '~/utils/credits'

it('accepts the manifest and reports each kind of error', () => {
  expect(validateCredits(CREDITS)).toEqual([])
  expect(validateCredits([...CREDITS, { ...CREDITS[0] }])).toContain('duplicate id: ' + CREDITS[0].id)
  expect(validateCredits([{ ...CREDITS[0], id: 'x', licenceUrl: '' }])).toContain('missing licenceUrl: x')
  expect(validateCredits([{ ...CREDITS[0], id: 'y', licence: 'CC-BY-4.0', attributionText: '' }], { requireAttribution: true })).toContain('missing attributionText: y')
  expect(CREDITS.map(c => c.id)).toEqual(expect.arrayContaining(['nuxt', 'three', 'vitest']))
})

it('reports malformed ids, missing fields, shipped build-only entries and missing files', () => {
  const base = CREDITS[0]
  expect(validateCredits([{ ...base, id: 'Bad ID!' }])).toContain('malformed id: Bad ID!')
  expect(validateCredits([{ ...base, id: 'no-title', title: '' }])).toContain('missing title: no-title')
  expect(validateCredits([{ ...base, id: 'no-licence', licence: '' }])).toContain('missing licence: no-licence')
  expect(validateCredits([{ ...base, id: 'build', buildOnly: true, usedIn: ['game'] }])).toContain('buildOnly marked shipped: build')
  expect(validateCredits([{ ...base, id: 'empty-path', localPath: '' }])).toContain('missing localPath: empty-path')
  expect(validateCredits([{ ...base, id: 'gone', localPath: 'LICENSE.txt' }], { fileExists: () => false })).toContain('missing file: LICENSE.txt')
  expect(validateCredits([{ ...base, id: 'present', localPath: 'LICENSE.txt' }], { fileExists: () => true })).toEqual([])
})

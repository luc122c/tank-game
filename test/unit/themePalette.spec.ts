import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

it('uses the orange palette from lukenelson.co.uk across the site theme', () => {
  const css = readFileSync(join(process.cwd(), 'app/assets/css/main.css'), 'utf8')
  expect(css).toContain('--color-primary: #ff8008;')
  expect(css).toContain('--color-grey: #232323;')
  expect(css).toContain('--color-black: #191919;')
  expect(css).toContain('--color-panel: #20232c;')
  expect(css).toContain('--color-text: #f5f5f5;')
  expect(css).toContain('--accent: var(--color-primary);')
  expect(css).not.toContain('#2fd4c4')
  expect(css).not.toContain('#8ff4e8')
  expect(css).not.toContain('rgba(47, 212, 196')
})

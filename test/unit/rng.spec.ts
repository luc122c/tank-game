import { expect, it } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { SeededRng } from '~/game/rng'

it('produces deterministic sequences per seed and in-range ints', () => {
  const a = new SeededRng(42)
  const b = new SeededRng(42)
  const c = new SeededRng(43)
  const seqA = Array.from({ length: 10 }, () => a.nextFloat())
  const seqB = Array.from({ length: 10 }, () => b.nextFloat())
  const seqC = Array.from({ length: 10 }, () => c.nextFloat())
  expect(seqA).toEqual(seqB)
  expect(seqA).not.toEqual(seqC)
  expect(seqA.every((value) => value >= 0 && value < 1)).toBe(true)

  const rng = new SeededRng(0)
  for (let index = 0; index < 1000; index += 1) {
    const value = rng.int(3, 7)
    expect(Number.isInteger(value)).toBe(true)
    expect(value).toBeGreaterThanOrEqual(3)
    expect(value).toBeLessThan(7)
  }
  expect(new SeededRng(1).int(5, 5)).toBe(5)
})

function listSimFiles(dir: string): string[] {
  const files: string[] = []
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) {
      files.push(...listSimFiles(path))
    } else if (path.endsWith('.ts')) {
      files.push(path)
    }
  }
  return files
}

it('keeps the simulation core free of Math.random and browser/framework imports', () => {
  const root = join(process.cwd(), 'app/game')
  const excluded = ['engine.ts', 'input.ts', 'loop.ts', 'audio.ts']
  const files = listSimFiles(root).filter((path) => {
    const rel = relative(root, path).replaceAll('\\', '/')
    if (rel.startsWith('render/')) return false
    if (excluded.includes(rel)) return false
    return true
  })
  expect(files.length).toBeGreaterThan(0)
  for (const file of files) {
    const source = readFileSync(file, 'utf8')
    const rel = relative(process.cwd(), file)
    expect(source, `${rel} must not call Math.random()`).not.toContain('Math.random(')
    expect(source, `${rel} must not import three`).not.toMatch(/from\s+['"]three(?:\/webgpu)?['"]/)
    expect(source, `${rel} must not import vue/nuxt`).not.toMatch(/from\s+['"](?:vue|nuxt)/)
    expect(source, `${rel} must not import browser renderer/audio/engine modules`).not.toMatch(/from\s+['"][^'"]*(?:render\/|audio|engine|input|loop)['"]/)
  }
})

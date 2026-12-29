import { expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const root = process.cwd()

it('pins every workflow action to a full commit SHA with a version comment', () => {
  const workflowsDir = join(root, '.github/workflows')
  const files = readdirSync(workflowsDir).filter((file) => /\.ya?ml$/.test(file))
  expect(files.length).toBeGreaterThan(0)
  let actionCount = 0
  for (const file of files) {
    const content = readFileSync(join(workflowsDir, file), 'utf8')
    for (const line of content.split('\n')) {
      const match = line.match(/^\s*uses:\s*([^#\s]+)(?:\s+#\s*(\S+))?/)
      if (!match) continue
      actionCount += 1
      expect(match[1], `${file}: ${line.trim()}`).toMatch(/^[^@\s]+@[0-9a-f]{40}$/)
      expect(match[2], `${file}: ${line.trim()}`).toMatch(/^v\d+\.\d+\.\d+$/)
    }
  }
  expect(actionCount).toBeGreaterThanOrEqual(5)
  for (const file of ['ci.yml', 'deploy-cloudflare.yml']) {
    const content = readFileSync(join(workflowsDir, file), 'utf8')
    expect(content, file).toContain('npm ci --no-audit --no-fund')
  }
})

it('configures Dependabot to update pinned GitHub Actions weekly', () => {
  const dependabot = readFileSync(join(root, '.github/dependabot.yml'), 'utf8')
  expect(dependabot).toContain('version: 2')
  expect(dependabot).toContain('package-ecosystem: github-actions')
  expect(dependabot).toMatch(/directory:\s*\//)
  expect(dependabot).toMatch(/interval:\s*weekly/)
  expect(dependabot).toContain('groups:')
  expect(dependabot).toContain('patterns:')
})

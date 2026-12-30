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
  expect(actionCount).toBeGreaterThanOrEqual(2)
  const ci = readFileSync(join(workflowsDir, 'ci.yml'), 'utf8')
  expect(ci).toContain('corepack enable')
  expect(ci).toContain('corepack npm ci --no-audit --no-fund')
  expect(ci).toContain('corepack npm test')
  expect(ci).toContain('corepack npx wrangler deploy --dry-run')
})

it('skips CI only for docs-only pull requests and main pushes', () => {
  const ci = readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8')
  const ignoredPaths = [
    'docs/**',
    'research/**',
    'README.md',
    'AGENTS.md',
    'LICENSE',
    'ASSET-LICENSES.md',
  ]
  expect(ci.match(/^\s+paths-ignore:$/gm)).toHaveLength(2)
  for (const path of ignoredPaths) {
    expect(ci.match(new RegExp(`^\\s+- '${path.replaceAll('*', '\\*')}'$`, 'gm'))).toHaveLength(2)
  }
  expect(ci).toContain('workflow_dispatch:')
  // Code, config, test and workflow changes must still run the full CI job.
  for (const path of ['app/**', 'public/**', 'test/**', '.github/workflows/ci.yml', 'nuxt.config.ts']) {
    expect(ignoredPaths.some((pattern) => pattern === path)).toBe(false)
  }
})

it('pins npm 12 through packageManager for Corepack', () => {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { packageManager?: string }
  expect(pkg.packageManager).toBe('npm@12.2.3')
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

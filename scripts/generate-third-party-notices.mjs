#!/usr/bin/env node
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const outFile = join(root, 'public', 'licenses', 'THIRD-PARTY-NOTICES.md')

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    return null
  }
}

function indexNodeModules(nodeModulesDir, index, depth = 0) {
  if (!existsSync(nodeModulesDir) || depth > 4) return
  let entries
  try {
    entries = readdirSync(nodeModulesDir, { withFileTypes: true })
  } catch {
    return
  }
  for (const entry of entries) {
    if (entry.name === '.bin' || entry.name.startsWith('.')) continue
    if (!entry.isDirectory() && !entry.isSymbolicLink()) continue
    if (entry.name.startsWith('@')) {
      const scopeDir = join(nodeModulesDir, entry.name)
      let scoped = []
      try {
        scoped = readdirSync(scopeDir, { withFileTypes: true })
      } catch {
        continue
      }
      for (const sub of scoped) {
        if (!sub.isDirectory() && !sub.isSymbolicLink()) continue
        addPackageDir(join(scopeDir, sub.name), index, depth)
      }
    } else {
      addPackageDir(join(nodeModulesDir, entry.name), index, depth)
    }
  }
}

function addPackageDir(dir, index, depth) {
  const pkg = readJson(join(dir, 'package.json'))
  if (!pkg || typeof pkg.name !== 'string' || typeof pkg.version !== 'string') return
  index.set(`${pkg.name}@${pkg.version}`, { dir, pkg })
  const nested = join(dir, 'node_modules')
  if (existsSync(nested)) indexNodeModules(nested, index, depth + 1)
}

function collectProductionPackages() {
  let stdout = ''
  try {
    stdout = execFileSync('npm', ['ls', '--omit=dev', '--all', '--json'], {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
  } catch (error) {
    if (error && typeof error.stdout === 'string' && error.stdout.trim()) stdout = error.stdout
    else throw error
  }
  const tree = JSON.parse(stdout)
  const found = new Map()
  function walk(deps) {
    if (!deps || typeof deps !== 'object') return
    for (const [name, info] of Object.entries(deps)) {
      if (!info || typeof info !== 'object') continue
      const version = typeof info.version === 'string' ? info.version : ''
      if (version) {
        const key = `${name}@${version}`
        if (!found.has(key)) found.set(key, { name, version })
      }
      walk(info.dependencies)
    }
  }
  walk(tree.dependencies)
  return [...found.values()].sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version))
}

function findNoticeText(dir, pkg) {
  if (dir) {
    let files = []
    try {
      files = readdirSync(dir)
        .filter((file) => /^(LICEN[CS]E|COPYING|UNLICENSE)([-._].*)?$/i.test(file))
        .sort()
    } catch {
      files = []
    }
    const notices = []
    const usedFiles = []
    for (const file of files) {
      const full = join(dir, file)
      try {
        if (!statSync(full).isFile()) continue
        const text = readFileSync(full, 'utf8').trim()
        if (text) {
          notices.push(text)
          usedFiles.push(file)
        }
      } catch {
        // keep looking
      }
    }
    if (notices.length > 0) return { text: notices.join('\n\n'), file: usedFiles.join(', ') }
  }
  const license = typeof pkg?.license === 'string'
    ? pkg.license
    : typeof pkg?.licenses === 'object' && pkg.licenses
      ? JSON.stringify(pkg.licenses)
      : 'UNKNOWN'
  return { text: `License declared in package.json: ${license}`, file: null }
}

function sourceFor(pkg, name, version) {
  if (typeof pkg?.repository === 'string') return pkg.repository
  if (pkg?.repository && typeof pkg.repository.url === 'string') return pkg.repository.url
  if (typeof pkg?.homepage === 'string') return pkg.homepage
  return `https://www.npmjs.com/package/${name}/v/${version}`
}

const packages = collectProductionPackages()
const index = new Map()
indexNodeModules(join(root, 'node_modules'), index)

const lines = [
  '# Third-party notices',
  '',
  'This file is generated from the production dependency tree by `npm run licences:notices` (`scripts/generate-third-party-notices.mjs`). It lists every direct and transitive production dependency with its version, licence and copyright/notice text. Build-only dev dependencies are listed in the site Credits/Licences pages instead.',
  '',
  `Generated: ${packages.length} production package entries.`,
  '',
]

let missing = 0
for (const { name, version } of packages) {
  const entry = index.get(`${name}@${version}`)
  if (!entry) missing += 1
  const pkg = entry?.pkg ?? { name, version }
  const license = typeof pkg.license === 'string'
    ? pkg.license
    : pkg.license && typeof pkg.license === 'object'
      ? JSON.stringify(pkg.license)
      : 'UNKNOWN'
  const notice = findNoticeText(entry?.dir, pkg)
  lines.push(`## ${name}@${version}`)
  lines.push('')
  lines.push(`- Licence: ${license}`)
  lines.push(`- Source: ${sourceFor(pkg, name, version)}`)
  if (notice.file) lines.push(`- Notice file: ${notice.file}`)
  lines.push('')
  lines.push('~~~~text')
  lines.push(notice.text)
  lines.push('~~~~')
  lines.push('')
}

mkdirSync(dirname(outFile), { recursive: true })
writeFileSync(outFile, lines.join('\n'), 'utf8')
console.log(`Wrote ${outFile} (${packages.length} production packages, ${missing} missing from node_modules index)`)
if (missing > 0) process.exitCode = 1

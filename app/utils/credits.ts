export type CreditCategory = 'original' | 'library' | 'service' | 'model' | 'texture' | 'audio' | 'font-ui'

export type CreditEntry = {
  id: string
  category: CreditCategory
  title: string
  packageName?: string
  version?: string
  creator?: string
  sourceUrl?: string
  licence: string
  licenceUrl: string
  changes?: string
  usedIn?: string[]
  attributionText?: string
  buildOnly?: boolean
  localPath?: string
}

export const CREDIT_CATEGORIES: { id: CreditCategory; label: string }[] = [
  { id: 'original', label: 'Original work' },
  { id: 'library', label: 'Libraries' },
  { id: 'service', label: 'Services and hosting' },
  { id: 'model', label: '3D models' },
  { id: 'texture', label: 'Textures' },
  { id: 'audio', label: 'Audio' },
  { id: 'font-ui', label: 'Fonts and UI' },
]

const ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/

function isCcByLicence(licence: string): boolean {
  return licence.trim().replace(/\s+/g, '-').toUpperCase().startsWith('CC-BY')
}

export function validateCredits(
  entries: CreditEntry[],
  opts: { requireAttribution?: boolean; fileExists?: (localPath: string) => boolean } = {},
): string[] {
  const errors: string[] = []
  const seen = new Set<string>()

  for (const entry of entries) {
    const id = entry.id?.trim() ?? ''
    if (!id || !ID_PATTERN.test(id)) {
      errors.push(`malformed id: ${entry.id ?? ''}`)
      continue
    }
    if (seen.has(id)) {
      errors.push(`duplicate id: ${id}`)
    }
    seen.add(id)

    if (!entry.title?.trim()) errors.push(`missing title: ${id}`)
    if (!entry.licence?.trim()) errors.push(`missing licence: ${id}`)
    if (!entry.licenceUrl?.trim()) errors.push(`missing licenceUrl: ${id}`)

    if (opts.requireAttribution && entry.licence && isCcByLicence(entry.licence) && !entry.attributionText?.trim()) {
      errors.push(`missing attributionText: ${id}`)
    }

    if (entry.buildOnly && entry.usedIn?.some((target) => target === 'game' || target === 'site')) {
      errors.push(`buildOnly marked shipped: ${id}`)
    }

    if (entry.localPath !== undefined) {
      if (!entry.localPath.trim()) {
        errors.push(`missing localPath: ${id}`)
      } else if (opts.fileExists && !opts.fileExists(entry.localPath)) {
        errors.push(`missing file: ${entry.localPath}`)
      }
    }
  }

  return errors
}

export function groupCredits(entries: CreditEntry[]): { category: CreditCategory; label: string; entries: CreditEntry[] }[] {
  return CREDIT_CATEGORIES.map(({ id, label }) => ({
    category: id,
    label,
    entries: entries.filter((entry) => entry.category === id),
  }))
}

export type ResolvedUmamiScriptUrl = {
  url: string
  warning: string | null
}

export function resolveUmamiScriptUrl(raw: string | undefined): ResolvedUmamiScriptUrl {
  const trimmed = typeof raw === 'string' ? raw.trim() : ''
  if (!trimmed) return { url: '', warning: null }
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return { url: trimmed, warning: null }
    }
  } catch {
    // fall through to disabled warning
  }
  return {
    url: '',
    warning: 'NUXT_PUBLIC_UMAMI_SCRIPT_URL is not a valid http(s) URL; analytics and error reporting are disabled.',
  }
}

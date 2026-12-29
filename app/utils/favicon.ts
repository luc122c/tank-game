export type FaviconPalette = {
  background: string
  hull: string
  turret: string
  barrel: string
}

export const FALLBACK_FAVICON_PALETTE: FaviconPalette = {
  background: '#191919',
  hull: '#ff8008',
  turret: '#f5f5f5',
  barrel: '#ffb066',
}

const XML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
}

function escapeXmlAttribute(value: string): string {
  return value.replace(/[&<>"']/g, (character) => XML_ESCAPES[character] ?? character)
}

export function buildFaviconSvg(palette: FaviconPalette = FALLBACK_FAVICON_PALETTE): string {
  const background = escapeXmlAttribute(palette.background)
  const hull = escapeXmlAttribute(palette.hull)
  const turret = escapeXmlAttribute(palette.turret)
  const barrel = escapeXmlAttribute(palette.barrel)
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="tank-game icon">',
    `<rect width="64" height="64" rx="14" fill="${background}"/>`,
    `<rect x="10" y="34" width="36" height="14" rx="4" fill="${hull}"/>`,
    `<rect x="18" y="24" width="20" height="12" rx="4" fill="${turret}"/>`,
    `<rect x="34" y="27" width="24" height="6" rx="3" fill="${barrel}"/>`,
    `<circle cx="20" cy="48" r="4" fill="${background}"/>`,
    `<circle cx="38" cy="48" r="4" fill="${background}"/>`,
    '</svg>',
  ].join('')
}

export function faviconDataUrl(palette: FaviconPalette = FALLBACK_FAVICON_PALETTE): string {
  return `data:image/svg+xml,${encodeURIComponent(buildFaviconSvg(palette))}`
}

export function paletteFromCss(getValue: (property: string) => string): FaviconPalette {
  const read = (property: string, fallback: string): string => getValue(property).trim() || fallback
  return {
    background: read('--color-black', FALLBACK_FAVICON_PALETTE.background),
    hull: read('--color-primary', FALLBACK_FAVICON_PALETTE.hull),
    turret: read('--color-text', FALLBACK_FAVICON_PALETTE.turret),
    barrel: read('--accent-strong', FALLBACK_FAVICON_PALETTE.barrel),
  }
}

export function syncFavicon(doc: Document): void {
  const styles = doc.defaultView?.getComputedStyle(doc.documentElement)
  const palette = styles
    ? paletteFromCss((property) => styles.getPropertyValue(property))
    : FALLBACK_FAVICON_PALETTE
  const href = faviconDataUrl(palette)
  let link = doc.querySelector<HTMLLinkElement>('link[rel~="icon"]')
  if (!link) {
    link = doc.createElement('link')
    link.rel = 'icon'
    doc.head.appendChild(link)
  }
  link.type = 'image/svg+xml'
  link.href = href
}

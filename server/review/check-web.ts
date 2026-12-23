// Colours and fonts in HTML, SVG and CSS against the brand. This is `webColours`, `webFonts` and the web branch of
// `checkPalette` in `scripts/check-palette.mjs` of the branding plugin, without the file reading: tests/unit/review.test.ts
// compares the findings with the plugin's when the plugin is installed.

const NAMED = ['white', 'black', 'red', 'blue', 'green', 'gray', 'grey', 'silver', 'navy', 'orange', 'yellow', 'purple', 'pink', 'brown', 'teal']
const COLOR_PROPS = '--[\\w-]+|color|background(?:-color|-image)?|border(?:-[a-z]+)*|outline(?:-color)?|fill|stroke|stop-color|box-shadow|text-shadow|caret-color|accent-color|bgcolor'

const norm = (h: string) => {
  h = h.toLowerCase()
  return /^#[0-9a-f]{3}$/.test(h) ? `#${[...h.slice(1)].map(c => c + c).join('')}` : h
}

export interface Used { kind: 'hex' | 'function' | 'name', value: string }

export function webColours(text: string): Used[] {
  const out: Used[] = []
  const re = new RegExp(`(?:^|[;{\\s"'])(${COLOR_PROPS})\\s*[:=]\\s*["']?([^;}"'<>]*)`, 'gi')
  for (const m of text.matchAll(re)) {
    const value = m[2]!
    for (const h of value.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) out.push({ kind: 'hex', value: norm(h[0]) })
    for (const f of value.matchAll(/\b(rgba?|hsla?)\(/gi)) out.push({ kind: 'function', value: `${f[1]!.toLowerCase()}()` })
    for (const w of value.matchAll(/\b([a-z]+)\b/gi)) if (NAMED.includes(w[1]!.toLowerCase()) && !/^--/.test(m[1]!)) out.push({ kind: 'name', value: w[1]!.toLowerCase() })
  }
  return out
}

export function webFonts(text: string): string[] {
  const out: string[] = []
  for (const m of text.matchAll(/(?:^|[;{\s"'])font-family\s*:\s*([^;}<]*)/gi)) {
    const v = m[1]!.trim()
    const first = /^["']/.test(v) ? v.slice(1).split(v[0]!)[0]!.trim() : v.split(/[,"']/)[0]!.trim()
    if (first && !/^(inherit|initial|unset|var\()/i.test(first)) out.push(first)
  }
  return out
}

export interface PaletteFindings { colours: string[], fonts: string[] }

// What is off the brand: the colours (as the plugin words them) and, for HTML, the leading font families.
export function checkWeb(text: string, kind: 'html' | 'svg' | 'css', paletteHex: string[], families: string[]): PaletteFindings {
  const palette = new Set(paletteHex.map(h => h.toLowerCase()))
  const own = new Set(families.map(f => f.toLowerCase()))
  const colours = new Set<string>()
  for (const c of webColours(text)) {
    if (c.kind === 'hex' && !palette.has(c.value) && !(c.value.length === 9 && palette.has(c.value.slice(0, 7)))) colours.add(`colour ${c.value.toUpperCase()} is not in the palette`)
    if (c.kind === 'function') colours.add(`${c.value} is not checked; write the palette hex instead`)
    if (c.kind === 'name') colours.add(`the colour name "${c.value}" is not in the palette; write the palette hex`)
  }
  const fonts = new Set<string>()
  if (kind === 'html') for (const f of webFonts(text)) if (!own.has(f.toLowerCase())) fonts.add(`font "${f}" leads a font-family but is not one of the brand fonts`)
  return { colours: [...colours], fonts: [...fonts] }
}

// The text a reader of an HTML file sees, one line per block, so that a heading and a button are not one sentence.
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'', nbsp: ' ', euro: '€', ndash: '–', mdash: '—', hellip: '…', laquo: '«', raquo: '»' }
export function visibleLines(html: string): string[] {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6]|section|header|footer|main|nav|article|aside|button|a|td|th|tr|table|ul|ol|blockquote|figcaption|label|title)>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n: string) => ENTITIES[n.toLowerCase()] ?? m)
    .split('\n')
    .map(l => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
}

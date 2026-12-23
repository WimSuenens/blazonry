import { facts } from '../interview/brand'
import type { Doc } from '../interview/brand'

// The tokens of the brand: the same file the branding plugin makes (`scripts/tokens.mjs`, Design Tokens Community Group
// format), and the same values as CSS custom properties. Made from the brand book, never edited back into it.
// tests/unit/tokens.test.ts compares the JSON with the plugin's when the plugin is installed.

export const EXTENSION_KEY = 'io.github.wimsuenens.branding'

export function tokens(doc: Doc) {
  const f = facts(doc)
  const out: Record<string, unknown> = {
    $description: `Generated from branding/brand.md (${f.name}, version ${f.version}, ${f.status}). Do not edit: run the generator again.`
  }
  const extension: Record<string, unknown> = { name: f.name, version: f.version, status: f.status, source: 'branding/brand.md' }
  out.$extensions = { [EXTENSION_KEY]: extension }
  if (f.colours.length) {
    out.color = Object.fromEntries(f.colours.map((c) => {
      const n = Number.parseInt(c.hex.slice(1), 16)
      const components = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => Number((v / 255).toFixed(4)))
      return [c.role, { $type: 'color', $value: { colorSpace: 'srgb', components, alpha: 1, hex: c.hex.toLowerCase() }, $description: c.name }]
    }))
  }
  if (f.icons.length) {
    extension.icons = f.icons.map(i => ({ set: i.set, source: i.source, ...(i.licence ? { licence: i.licence } : {}) }))
    const sized = f.icons.find(i => i.size || i.stroke)
    if (sized) {
      const icon: Record<string, unknown> = {}
      for (const k of ['size', 'stroke'] as const) if (sized[k]) icon[k] = { $type: 'dimension', $value: { value: Number(sized[k]), unit: 'px' }, $description: sized.set }
      out.icon = icon
    }
  }
  if (f.fonts.length) {
    out.font = Object.fromEntries(f.fonts.map(x => [x.role, { $type: 'fontFamily', $value: x.fallback ? [x.family, x.fallback] : x.family, $description: `licence: ${x.licence}` }]))
  }
  return out
}

export const tokensJson = (doc: Doc) => `${JSON.stringify(tokens(doc), null, 2)}\n`

// The same values for a stylesheet: --color-<role>, --font-<role>, --icon-size and --icon-stroke.
export function tokensCss(doc: Doc): string {
  const f = facts(doc)
  const lines = [`/* Generated from branding/brand.md (${f.name.replace(/\*\//g, '')}, version ${f.version}, ${f.status}). Do not edit: export it again. */`, ':root {']
  const name = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  for (const c of f.colours) lines.push(`  --color-${name(c.role)}: ${c.hex.toLowerCase()};`)
  for (const x of f.fonts) lines.push(`  --font-${name(x.role)}: "${x.family.replace(/["\\]/g, '')}"${x.fallback ? `, ${x.fallback}` : ''};`)
  const sized = f.icons.find(i => i.size || i.stroke)
  if (sized?.size) lines.push(`  --icon-size: ${Number(sized.size)}px;`)
  if (sized?.stroke) lines.push(`  --icon-stroke: ${Number(sized.stroke)}px;`)
  lines.push('}')
  return `${lines.join('\n')}\n`
}

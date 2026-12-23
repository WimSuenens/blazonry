// Checks a logo SVG against the palette of the brand. This is `scripts/check-logo.mjs` of the branding plugin, without the
// file reading: tests/unit/check-drawings.test.ts compares the findings with the plugin's when the plugin is installed.

const NEUTRAL = new Set(['none', 'currentcolor', 'transparent', 'inherit'])

export const normaliseColour = (v: string) => {
  v = v.trim().toLowerCase()
  const m = v.match(/^#([0-9a-f]{3})$/)
  return m ? `#${[...m[1]!].map(c => c + c).join('')}` : v
}

export function colorsIn(svg: string): string[] {
  const found: string[] = []
  for (const m of svg.matchAll(/\b(?:fill|stroke|stop-color|color)="([^"]*)"/g)) found.push(m[1]!)
  for (const m of svg.matchAll(/\b(?:fill|stroke|stop-color|color)\s*:\s*([^;"}]+)/g)) found.push(m[1]!)
  return found.map(normaliseColour).filter(v => v && !v.startsWith('url(#'))
}

export function checkLogo(svg: string, paletteHex: string[], { mono = false } = {}): string[] {
  const problems: string[] = []
  const root = svg.match(/<svg\b[^>]*>/i)
  if (!root) return ['the file has no <svg> element']
  if (!/\bviewBox="[^"]+"/.test(root[0])) problems.push('the <svg> has no viewBox, so it cannot scale')
  if (!/\brole="img"/.test(root[0]) || !(/\baria-label="[^"]+"/.test(root[0]) || /<title>[^<]+<\/title>/.test(svg))) problems.push('the <svg> needs role="img" and a name (aria-label or <title>)')
  if (/<script\b/i.test(svg) || /\son[a-z]+\s*=/i.test(svg) || /<foreignObject\b/i.test(svg)) problems.push('the logo holds a script, an event handler or a foreignObject')
  if (/(?:href|xlink:href)\s*=\s*["']\s*(?:https?:)?\/\//i.test(svg) || /url\(\s*["']?\s*(?:https?:)?\/\//i.test(svg) || /@import/i.test(svg)) problems.push('the logo points at an external resource')
  for (const t of svg.match(/<text\b[^>]*>/gi) ?? []) if (!/\btextLength=/.test(t)) problems.push('a <text> has no textLength, so its width depends on the font and the last letter can be cut off')

  const palette = new Set(paletteHex.map(h => h.toLowerCase()))
  const used = new Set<string>()
  for (const c of colorsIn(svg)) {
    if (NEUTRAL.has(c)) continue
    used.add(c)
    if (!/^#[0-9a-f]{6}$/.test(c)) problems.push(`colour "${c}" is not a hex value`)
    else if (!palette.has(c)) problems.push(`colour ${c.toUpperCase()} is not in the palette of brand.md`)
  }
  if (used.size === 0) problems.push('the logo names no colour; give every shape an explicit fill or stroke from the palette')
  if (mono && used.size > 1) problems.push(`the one-colour version uses ${used.size} colours`)
  return [...new Set(problems)]
}

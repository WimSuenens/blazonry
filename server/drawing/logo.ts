import { checkLogo } from './check-logo'
import { decisionsOf, facts } from '../interview/brand'
import type { Doc } from '../interview/brand'

// Logo files: what is accepted, how a model is asked to draw concepts, and the three concepts Blazonry draws itself when no
// model is set (so the page can be tried and tested without a key). Whatever comes in, from an upload or from a model, is
// untrusted text: it is checked before it is stored and shown only as an image or as the checked, cleaned markup.

export const VARIANTS = ['primary', 'mono', 'icon'] as const
export type Variant = (typeof VARIANTS)[number]
export const DIRECTIONS = ['wordmark', 'monogram', 'symbol'] as const
export type Direction = (typeof DIRECTIONS)[number]
export interface Concept { direction: Direction, idea: string, svg: string }
export const MAX_LOGO_BYTES = 100_000

// The checks of the plugin (check-logo.ts) and four more of ours, because the file is shown inside a page: no <style>
// (its rules would reach the page), no <image> or <use> or <a> (they point elsewhere), no second <svg>, a size cap.
export function logoProblems(svg: string, paletteHex: string[], { mono = false } = {}): string[] {
  const problems = checkLogo(svg, paletteHex, { mono })
  if (Buffer.byteLength(svg) > MAX_LOGO_BYTES) problems.push(`the file is larger than ${MAX_LOGO_BYTES / 1000} KB`)
  if (/<style\b/i.test(svg)) problems.push('the logo holds a <style> element; give every shape its own fill and stroke attributes')
  if (/<(?:image|use|a|iframe|embed|object)\b/i.test(svg)) problems.push('the logo holds an <image>, <use>, <a> or embedded element; draw every shape in the file itself')
  if ((svg.match(/<svg\b/gi) ?? []).length > 1) problems.push('the file holds more than one <svg>')
  return [...new Set(problems)]
}

// The text of the file as it is stored: no XML prolog, doctype or comments, and the namespace an image needs. A file
// without `xmlns` passes the checks and is blank as an <img>, so it is added here.
export function cleanLogo(raw: string): string {
  let svg = raw.replace(/^\uFEFF/, '').replace(/<\?xml[\s\S]*?\?>/g, '').replace(/<!DOCTYPE[\s\S]*?>/gi, '').replace(/<!--[\s\S]*?-->/g, '').trim()
  svg = svg.replace(/<svg\b([^>]*)>/i, (whole, attrs: string) => /\sxmlns\s*=/.test(attrs) ? whole : `<svg xmlns="http://www.w3.org/2000/svg"${attrs}>`)
  return svg
}

// A model often starts with a sheet of the background colour. The file is placed on that colour already, and on another
// one the sheet would show as a block, so it goes: only the first shape, only when it covers the whole drawing.
export function withoutSheet(svg: string, background: string | undefined): string {
  const box = svg.match(/\bviewBox="([^"]+)"/)?.[1]?.trim().split(/[\s,]+/).map(Number)
  const shape = svg.match(/<(?:rect|circle|ellipse|path|line|polygon|polyline|text|g)\b[^>]*>/i)?.[0]
  if (!background || box?.length !== 4 || !shape || !/^<rect\b/i.test(shape)) return svg
  const attr = (name: string) => shape.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1]
  const covers = (size: string | undefined, whole: number) => size === '100%' || Number(size) >= whole
  const starts = (at: string | undefined, edge: number) => Number(at ?? 0) <= edge
  if (attr('fill')?.toLowerCase() !== background.toLowerCase() || !starts(attr('x'), box[0]!) || !starts(attr('y'), box[1]!) || !covers(attr('width'), box[2]!) || !covers(attr('height'), box[3]!)) return svg
  const from = svg.indexOf(shape)
  return svg.slice(0, from) + svg.slice(from + shape.length).replace(shape.endsWith('/>') ? '' : /^\s*<\/rect>/, '')
}

// The same file for placing in a page: no fixed size, left-aligned, and a class the page styles.
export function inlineLogo(svg: string): string {
  return svg.replace(/<svg\b([^>]*)>/i, (_whole, attrs: string) => {
    const bare = attrs.replace(/\s(?:width|height|class|preserveAspectRatio)\s*=\s*"[^"]*"/g, '')
    return `<svg class="logo"${bare} preserveAspectRatio="xMinYMid meet">`
  })
}

export interface Brief {
  name: string
  decisions: { section: string, text: string }[]
  palette: { role: string, name: string, hex: string }[]
  font?: { family: string, fallback?: string }
}

export function briefOf(doc: Doc): Brief {
  const f = facts(doc)
  const wanted = ['Purpose', 'Positioning', 'Personality and tone', 'Core message', 'Naming', 'Logo']
  const heading = f.fonts.find(x => x.role === 'heading') ?? f.fonts[0]
  return {
    name: f.name,
    decisions: decisionsOf(doc).filter(d => wanted.includes(d.section)).map(d => ({ section: d.section, text: d.text })),
    palette: f.colours,
    font: heading ? { family: heading.family, fallback: heading.fallback } : undefined
  }
}

export const SYSTEM = 'You draw logo concepts as SVG for a brand book. You only use what the brief says about the company; you invent no facts. You answer in the exact block form you are asked for and write nothing outside the blocks.'

export function logoPrompt(b: Brief): string {
  const facts = b.decisions.map(d => `- ${d.section}: ${d.text}`).join('\n') || '- (no decisions yet)'
  const stack = b.font ? `${b.font.family}, ${b.font.fallback ?? 'sans-serif'}` : 'sans-serif'
  return `Brand name: "${b.name}"
Decisions of the brand book:
${facts}
Palette: ${b.palette.map(c => `${c.name} ${c.hex} (${c.role})`).join(', ')}
Heading font: ${stack}

Draw three logo concepts as SVG, one per direction:
1. wordmark: the name set in the heading font with one deliberate detail (a cut, a dot, a joined pair of letters).
2. monogram: the initial or two in a simple container (circle, square or rounded square), the name small beside it.
3. symbol: one geometric symbol on an idea from the decisions above, built from at most three primitives (circle, line, curve), left of the wordmark.

SVG rules, all checked by a program:
- A viewBox, role="img" and an aria-label or <title>. No width or height on the <svg>.
- Colours are hex values from the palette only, on every shape (a fill, or a stroke, or both). No colour names, no gradients, no effects, no <style> element.
- Every <text> has textLength with lengthAdjust="spacingAndGlyphs", a font-family stack ending in a generic family, and room in the viewBox for the full textLength.
- No background: no shape behind the whole drawing. Every concept is shown on the background colour of the palette.
- No script, no event handler, no external resource, no embedded raster, no <image>, <use> or <a>.

Answer with exactly three blocks and nothing else, in this form:
<logo direction="wordmark" idea="one line on the idea from the decisions that it draws on">
<svg ...>...</svg>
</logo>`
}

export const repairPrompt = (failing: { direction: string, problems: string[] }[]) =>
  `A program checked your drawings. These failed:\n${failing.map(x => `- ${x.direction}: ${x.problems.join('; ')}`).join('\n')}\n\nAnswer again with only the failing concepts, corrected, in the same block form, and nothing else.`

export function parseConcepts(text: string): { direction: string, idea: string, svg: string }[] {
  return [...text.matchAll(/<logo\b([^>]*)>\s*([\s\S]*?)\s*<\/logo>/g)].map((m) => {
    const attrs = Object.fromEntries([...m[1]!.matchAll(/(\w+)="([^"]*)"/g)].map(a => [a[1]!, a[2]!]))
    return { direction: attrs.direction ?? '', idea: (attrs.idea ?? '').slice(0, 300), svg: m[2]!.match(/<svg[\s\S]*<\/svg>/i)?.[0] ?? '' }
  })
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// Three concepts made without a model: the name in the heading font, its initials in a tile, and a ring with a mark. They
// draw nothing the brand did not say, and they pass every check.
export function scriptedConcepts(b: Brief): Concept[] {
  const pick = (role: string, fallback: string) => b.palette.find(c => c.role === role)?.hex ?? fallback
  const ink = pick('text', '#111111')
  const paper = pick('background', '#FFFFFF')
  const primary = pick('primary', ink)
  const accent = pick('accent', primary)
  const stack = esc(`${b.font?.family ?? 'Georgia'}, ${b.font?.fallback ?? 'serif'}`)
  const name = esc(b.name)
  const length = (size: number) => Math.max(40, Math.round(b.name.length * size * 0.56))
  const text = (x: number, y: number, size: number, fill: string, anchor = '', content = name, textLength = length(size)) =>
    `<text x="${x}" y="${y}" textLength="${textLength}" lengthAdjust="spacingAndGlyphs" font-family="${stack}" font-size="${size}" font-weight="600"${anchor} fill="${fill}">${content}</text>`
  const wide = length(56)
  const initials = esc(b.name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => [...w][0]!.toUpperCase()).join('') || [...b.name][0] || '?')
  const small = length(36)
  const label = `role="img" aria-label="${name}"`
  const idea = 'The name, set plainly, with one mark that finishes it.'
  return [
    { direction: 'wordmark', idea, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wide + 70} 100" ${label}><title>${name}</title>${text(20, 70, 56, ink)}<circle cx="${wide + 40}" cy="64" r="8" fill="${accent}"/></svg>` },
    { direction: 'monogram', idea: 'The initials in a tile, the name beside them.', svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${small + 130} 100" ${label}><title>${name}</title><rect x="10" y="10" width="80" height="80" rx="14" fill="${primary}"/>${text(50, 64, 40, paper, ' text-anchor="middle"', initials, initials.length * 26)}${text(106, 62, 36, ink)}</svg>` },
    { direction: 'symbol', idea: 'A ring with one part drawn in the accent colour, left of the name.', svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${small + 140} 100" ${label}><title>${name}</title><circle cx="50" cy="50" r="34" fill="none" stroke="${primary}" stroke-width="9"/><path d="M50 16 A34 34 0 0 1 84 50" fill="none" stroke="${accent}" stroke-width="9"/>${text(106, 62, 36, ink)}</svg>` }
  ]
}

export interface Drawn { concepts: Concept[], failed: { direction: string, problems: string[] }[] }

// One call for the three concepts and, for what fails the checks, one repair call: a spike with claude-haiku-5-5 passed
// 15 of 15 first time, so a second round is only a safety net. `ask` is the model; without one the scripted concepts are used.
export async function drawConcepts(brief: Brief, ask: ((messages: { role: 'user' | 'assistant', content: string }[]) => Promise<string>) | null): Promise<Drawn> {
  const hex = brief.palette.map(c => c.hex)
  const judge = (items: { direction: string, idea: string, svg: string }[]) => DIRECTIONS.map((direction) => {
    const found = items.findLast(i => i.direction === direction)
    if (!found?.svg) return { direction, idea: '', svg: '', problems: ['the answer holds no concept for this direction'] }
    const svg = withoutSheet(cleanLogo(found.svg), brief.palette.find(c => c.role === 'background')?.hex)
    return { direction, idea: found.idea, svg, problems: logoProblems(svg, hex) }
  })
  if (!ask) return { concepts: scriptedConcepts(brief), failed: [] }
  const messages: { role: 'user' | 'assistant', content: string }[] = [{ role: 'user', content: logoPrompt(brief) }]
  const first = await ask(messages)
  let items = parseConcepts(first)
  let judged = judge(items)
  const failing = judged.filter(j => j.problems.length)
  if (failing.length) {
    messages.push({ role: 'assistant', content: first }, { role: 'user', content: repairPrompt(failing) })
    items = [...items, ...parseConcepts(await ask(messages))]
    judged = judge(items)
  }
  return {
    concepts: judged.filter(j => !j.problems.length).map(j => ({ direction: j.direction as Direction, idea: j.idea, svg: j.svg })),
    failed: judged.filter(j => j.problems.length).map(j => ({ direction: j.direction, problems: j.problems }))
  }
}

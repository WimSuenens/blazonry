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
// `id`: 1 to 3. Three concepts can have the same direction: the owner decides on the sign in the interview.
export interface Concept { id: string, direction: Direction, idea: string, svg: string }
const IDS = ['1', '2', '3']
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
  // What the owner decided about the sign: the name alone, a letter or a symbol.
  sign?: string
}

// `signs`: the numbers of the decisions that settle the sign. An imported book does not say which: then it is the first
// decision about the logo.
export function briefOf(doc: Doc, signs: number[] = []): Brief {
  const f = facts(doc)
  const wanted = ['Purpose', 'Positioning', 'Personality and tone', 'Core message', 'Naming', 'Logo']
  const heading = f.fonts.find(x => x.role === 'heading') ?? f.fonts[0]
  const logo = decisionsOf(doc).filter(d => d.section === 'Logo')
  return {
    name: f.name,
    sign: (logo.findLast(d => signs.includes(d.n)) ?? logo[0])?.text,
    decisions: decisionsOf(doc).filter(d => wanted.includes(d.section)).map(d => ({ section: d.section, text: d.text })),
    palette: f.colours,
    font: heading ? { family: heading.family, fallback: heading.fallback } : undefined
  }
}

export const SYSTEM = 'You draw logo concepts as SVG for a brand book. You only use what the brief says about the company; you invent no facts. You answer in the exact block form you are asked for and write nothing outside the blocks.'

const KINDS: Record<Direction, string> = {
  wordmark: 'the name set in the heading font with one deliberate detail (a cut, a dot, a joined pair of letters).',
  monogram: 'the initial or two in a simple container (circle, square or rounded square), the name small beside it.',
  symbol: 'one geometric symbol on an idea from the decisions above, built from at most three primitives (circle, line, curve), left of the wordmark.'
}
const SIGNS: Record<Direction, RegExp> = {
  wordmark: /\b(name (?:alone|only)|(?:only|just) the name|wordmark|naam alleen|(?:alleen|enkel) de naam|woordmerk|nom seul|(?:seulement|uniquement) le nom|logotype)\b/i,
  monogram: /\b(letters?|initials?|monogram|beginletters?|initia(?:al|len)|lettres?|initiales?|monogramme)\b/i,
  symbol: /\b(symbols?|symbool|symbolen|beeldmerk|symboles?)\b/i
}
const DENIED = /\b(no|not|never|without|geen|niet|nooit|zonder|pas|sans|aucune?|jamais)\b/i
// Which of the three the decision names, when it names one and rules nothing out. Otherwise the model reads it.
export function directionIn(sign: string | undefined): Direction | null {
  if (!sign || DENIED.test(sign)) return null
  const named = DIRECTIONS.filter(d => SIGNS[d].test(sign))
  return named.length === 1 ? named[0]! : null
}

function assignment(sign: string | undefined): string {
  if (!sign) return `Draw three logo concepts as SVG, one per direction:\n${DIRECTIONS.map((d, i) => `${i + 1}. ${d}: ${KINDS[d]}`).join('\n')}`
  const named = directionIn(sign)
  const kind = named
    ? `All three have the direction "${named}": ${KINDS[named]}`
    : `All three have the one direction this decision asks for:\n${DIRECTIONS.map(d => `- ${d}: ${KINDS[d]}`).join('\n')}`
  return `The owner decided on the sign: "${sign}"
This decision is binding. Draw three logo concepts as SVG, numbered 1 to 3, that all follow it, with what it says must stay. Draw no other kind of logo. ${kind}
The three differ in the idea, the form or the composition within that decision. Where the decision says more than the description of the direction, or something else, the decision holds.`
}

export function logoPrompt(b: Brief): string {
  const facts = b.decisions.map(d => `- ${d.section}: ${d.text}`).join('\n') || '- (no decisions yet)'
  const stack = b.font ? `${b.font.family}, ${b.font.fallback ?? 'sans-serif'}` : 'sans-serif'
  return `Brand name: "${b.name}"
Decisions of the brand book:
${facts}
Palette: ${b.palette.map(c => `${c.name} ${c.hex} (${c.role})`).join(', ')}
Heading font: ${stack}

${assignment(b.sign)}

SVG rules, all checked by a program:
- A viewBox, role="img" and an aria-label or <title>. No width or height on the <svg>.
- Colours are hex values from the palette only, on every shape (a fill, or a stroke, or both). No colour names, no gradients, no effects, no <style> element.
- Every <text> has textLength with lengthAdjust="spacingAndGlyphs", a font-family stack ending in a generic family, and room in the viewBox for the full textLength.
- No background: no shape behind the whole drawing. Every concept is shown on the background colour of the palette.
- No script, no event handler, no external resource, no embedded raster, no <image>, <use> or <a>.

Answer with exactly three blocks and nothing else, in this form:
<logo id="1" direction="${directionIn(b.sign) ?? 'wordmark'}" idea="one line on the idea from the decisions that it draws on">
<svg ...>...</svg>
</logo>`
}

export const repairPrompt = (failing: { id: string, direction: string, problems: string[] }[]) =>
  `A program checked your drawings. These failed:\n${failing.map(x => `- ${x.id}, ${x.direction}: ${x.problems.join('; ')}`).join('\n')}\n\nAnswer again with only the failing concepts, corrected, in the same block form with the same id, and nothing else.`

type Answered = { id: string, direction: string, idea: string, svg: string }
export function parseConcepts(text: string): Answered[] {
  return [...text.matchAll(/<logo\b([^>]*)>\s*([\s\S]*?)\s*<\/logo>/g)].map((m) => {
    const attrs = Object.fromEntries([...m[1]!.matchAll(/(\w+)="([^"]*)"/g)].map(a => [a[1]!, a[2]!]))
    const direction = attrs.direction ?? ''
    return { id: attrs.id ?? String(DIRECTIONS.indexOf(direction as Direction) + 1), direction, idea: (attrs.idea ?? '').slice(0, 300), svg: m[2]!.match(/<svg[\s\S]*<\/svg>/i)?.[0] ?? '' }
  })
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// Three concepts made without a model: the name in the heading font, its initials in a tile, and a ring with a mark, or
// three of the one the owner decided on. They draw nothing the brand did not say, and they pass every check.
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
  const svg = (width: number, shapes: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 100" ${label}><title>${name}</title>${shapes}</svg>`
  const letters = (fill: string) => `${text(50, 64, 40, fill, ' text-anchor="middle"', initials, initials.length * 26)}${text(106, 62, 36, ink)}`
  const ring = `<circle cx="50" cy="50" r="34" fill="none" stroke="${primary}" stroke-width="9"/>`
  const drawings: Record<Direction, { idea: string, svg: string }[]> = {
    wordmark: [
      { idea: 'The name, set plainly, with one mark that finishes it.', svg: svg(wide + 70, `${text(20, 70, 56, ink)}<circle cx="${wide + 40}" cy="64" r="8" fill="${accent}"/>`) },
      { idea: 'The name on a line of its own.', svg: svg(wide + 40, `${text(20, 64, 56, ink)}<rect x="20" y="80" width="${wide}" height="6" fill="${accent}"/>`) },
      { idea: 'The name, with a bar where it starts.', svg: svg(wide + 60, `<rect x="16" y="26" width="8" height="48" fill="${accent}"/>${text(38, 70, 56, ink)}`) }
    ],
    monogram: [
      { idea: 'The initials in a tile, the name beside them.', svg: svg(small + 130, `<rect x="10" y="10" width="80" height="80" rx="14" fill="${primary}"/>${letters(paper)}`) },
      { idea: 'The initials in a disc, the name beside them.', svg: svg(small + 130, `<circle cx="50" cy="50" r="40" fill="${primary}"/>${letters(paper)}`) },
      { idea: 'The initials in an open frame, the name beside them.', svg: svg(small + 130, `<rect x="13" y="13" width="74" height="74" fill="none" stroke="${primary}" stroke-width="6"/>${letters(ink)}`) }
    ],
    symbol: [
      { idea: 'A ring with one part drawn in the accent colour, left of the name.', svg: svg(small + 140, `${ring}<path d="M50 16 A34 34 0 0 1 84 50" fill="none" stroke="${accent}" stroke-width="9"/>${text(106, 62, 36, ink)}`) },
      { idea: 'A ring around a full centre, left of the name.', svg: svg(small + 140, `${ring}<circle cx="50" cy="50" r="14" fill="${accent}"/>${text(106, 62, 36, ink)}`) },
      { idea: 'A ring that stands on a line, left of the name.', svg: svg(small + 140, `<circle cx="50" cy="44" r="28" fill="none" stroke="${primary}" stroke-width="9"/><path d="M16 84 H84" fill="none" stroke="${accent}" stroke-width="9"/>${text(106, 62, 36, ink)}`) }
    ]
  }
  const named = directionIn(b.sign)
  return IDS.map((id, i) => {
    const direction = named ?? DIRECTIONS[i]!
    return { id, direction, ...drawings[direction][named ? i : 0]! }
  })
}

export interface Drawn { concepts: Concept[], failed: { id: string, direction: string, problems: string[] }[] }

// One call for the three concepts and, for what fails the checks, one repair call: a spike with claude-haiku-5-5 passed
// 15 of 15 first time, so a second round is only a safety net. `ask` is the model; without one the scripted concepts are used.
export async function drawConcepts(brief: Brief, ask: ((messages: { role: 'user' | 'assistant', content: string }[]) => Promise<string>) | null): Promise<Drawn> {
  const hex = brief.palette.map(c => c.hex)
  const named = directionIn(brief.sign)
  const judge = (items: Answered[]) => IDS.map((id, i) => {
    const found = items.findLast(x => x.id === id)
    const direction = named ?? DIRECTIONS.find(d => d === found?.direction) ?? DIRECTIONS[i]!
    if (!found?.svg) return { id, direction, idea: '', svg: '', problems: ['the answer holds no concept with this number'] }
    const svg = withoutSheet(cleanLogo(found.svg), brief.palette.find(c => c.role === 'background')?.hex)
    return { id, direction, idea: found.idea, svg, problems: logoProblems(svg, hex) }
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
    concepts: judged.filter(j => !j.problems.length).map(j => ({ id: j.id, direction: j.direction, idea: j.idea, svg: j.svg })),
    failed: judged.filter(j => j.problems.length).map(j => ({ id: j.id, direction: j.direction, problems: j.problems }))
  }
}

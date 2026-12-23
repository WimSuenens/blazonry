import { checkIcon, checkSet, rulesFor } from './check-icons'
import { cleanLogo } from './logo'
import type { Brief } from './logo'

// The brand's own icons: how a model is asked to draw four to eight concepts in three style directions, what is checked,
// and the placeholder shapes Blazonry draws when there is no model. Like a logo, a drawing is untrusted text: it is checked
// before it is stored and shown only as an image or as the checked markup.

export const DIRECTIONS = ['A', 'B', 'C'] as const
export type Direction = (typeof DIRECTIONS)[number]
export const MIN_CONCEPTS = 4
export const MAX_CONCEPTS = 8
export const DIRECTION_WORDS: Record<Direction, string> = { A: 'geometric: circles and straight lines', B: 'organic: curves and rounded closed shapes', C: 'angular: polylines and sharp turns' }

export interface OwnRules { stroke: number, size: number }

// Lower-case words joined by hyphens, as the checker wants a file name.
export const conceptName = (text: string) => text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30)

export function conceptsOf(texts: string[]): string[] {
  return [...new Set(texts.map(conceptName).filter(Boolean))]
}

export interface DrawnIcon { direction: Direction, name: string, svg: string }
export interface Judged extends DrawnIcon { problems: string[] }

export function iconPrompt(b: Brief, concepts: string[], rules: OwnRules, imagery: string[]): string {
  const facts = [...b.decisions, ...imagery.map(text => ({ section: 'Imagery', text }))].map(d => `- ${d.section}: ${d.text}`).join('\n') || '- (no decisions yet)'
  return `Brand name: "${b.name}"
Decisions of the brand book:
${facts}
Palette: ${b.palette.map(c => `${c.name} ${c.hex} (${c.role})`).join(', ')}

Draw the brand's own icons: ${concepts.length} concepts (${concepts.join(', ')}), each in three style directions, so ${concepts.length * 3} icons. These are not interface icons: they carry the brand's ideas, and only what the decisions above say.
Directions: A ${DIRECTION_WORDS.A}; B ${DIRECTION_WORDS.B}; C ${DIRECTION_WORDS.C}.

Rules, all checked by a program:
- Each icon: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${rules.stroke}" stroke-linecap="round" stroke-linejoin="round"> with only path, circle, rect, ellipse, line, polyline, polygon and g inside.
- Outline only: every shape has fill="none". The stroke width is ${rules.stroke} everywhere. One colour (currentColor). One line cap and one line join throughout the whole answer, in all three directions.
- No text, no raster, no <style> or class, no transform, no href or url(). Use attributes only.
- Every centre line stays inside 2 to 22 on both axes (the stroke may reach the edge).
- One idea per icon, readable at 24 px: at most four strokes. A set looks like one hand.

Answer with exactly ${concepts.length * 3} icon blocks and three direction lines, and nothing else, in this form:
<icon direction="A" name="${concepts[0]}">
<svg ...>...</svg>
</icon>
<direction id="A" idea="one line on the idea of the brand this direction draws on"/>`
}

export const repairPrompt = (failing: { label: string, problems: string[] }[]) =>
  `A program checked your drawings. These failed:\n${failing.map(x => `- ${x.label}: ${x.problems.join('; ')}`).join('\n')}\n\nAnswer again with only the failing icons, corrected, in the same block form, and nothing else.`

export function parseIcons(text: string): { icons: { direction: string, name: string, svg: string }[], ideas: Partial<Record<Direction, string>> } {
  const icons = [...text.matchAll(/<icon\b([^>]*)>\s*([\s\S]*?)\s*<\/icon>/g)].map((m) => {
    const attrs = Object.fromEntries([...m[1]!.matchAll(/(\w+)="([^"]*)"/g)].map(a => [a[1]!, a[2]!]))
    return { direction: attrs.direction ?? '', name: attrs.name ?? '', svg: m[2]!.match(/<svg[\s\S]*<\/svg>/i)?.[0] ?? '' }
  })
  const ideas: Partial<Record<Direction, string>> = {}
  for (const m of text.matchAll(/<direction\b([^>]*?)\/?>/g)) {
    const attrs = Object.fromEntries([...m[1]!.matchAll(/(\w+)="([^"]*)"/g)].map(a => [a[1]!, a[2]!]))
    if ((DIRECTIONS as readonly string[]).includes(attrs.id ?? '')) ideas[attrs.id as Direction] = (attrs.idea ?? '').slice(0, 300)
  }
  return { icons, ideas }
}

// Placeholder shapes: with no model, the page can be tried. They say nothing about the concepts and are labelled so.
export function scriptedIcons(concepts: string[], rules: OwnRules): { icons: DrawnIcon[], ideas: Record<Direction, string> } {
  const root = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${rules.stroke}" stroke-linecap="round" stroke-linejoin="round">`
  const ends = [[12, 4], [20, 12], [12, 20], [4, 12]] as const
  const shapes: Record<Direction, (i: number) => string> = {
    A: (i) => {
      const [x, y] = ends[i % 4]!
      return `<circle cx="12" cy="12" r="8" fill="none"/><path d="M12 12L${x} ${y}" fill="none"/>`
    },
    B: i => `<path d="M4 16C4 8 12 4 20 8" fill="none"/><circle cx="${8 + (i % 4) * 3}" cy="18" r="2.5" fill="none"/>`,
    C: i => `<polyline points="4 ${18 - (i % 3)} 9 8 15 16 20 6" fill="none"/>`
  }
  return {
    icons: concepts.flatMap((name, i) => DIRECTIONS.map(direction => ({ direction, name, svg: `${root}${shapes[direction](i)}</svg>` }))),
    ideas: { A: 'Placeholder: circles and lines, drawn without a model.', B: 'Placeholder: curves, drawn without a model.', C: 'Placeholder: a polyline, drawn without a model.' }
  }
}

export interface OwnDrawn { icons: Judged[], ideas: Partial<Record<Direction, string>>, placeholder: boolean }

type Ask = (messages: { role: 'user' | 'assistant', content: string }[]) => Promise<string>

function judge(items: { direction: string, name: string, svg: string }[], concepts: string[], rules: OwnRules, hex: string[]): Judged[] {
  const checks = rulesFor(rules.stroke, hex)
  const out: Judged[] = []
  for (const direction of DIRECTIONS) {
    for (const name of concepts) {
      const found = items.findLast(i => i.direction === direction && i.name === name)
      if (!found?.svg) {
        out.push({ direction, name, svg: '', problems: ['the answer holds no icon for this concept in this direction'] })
        continue
      }
      const svg = cleanLogo(found.svg)
      out.push({ direction, name, svg, problems: checkIcon(svg, checks).problems })
    }
    // One cap and one join through the direction, and the whole set: a mixed direction is named on the icons that differ.
    const files = out.filter(o => o.direction === direction && o.svg).map(o => ({ file: `${o.name}.svg`, text: o.svg }))
    for (const row of checkSet(files, checks)) {
      const target = out.find(o => o.direction === direction && `${o.name}.svg` === row.file)
      if (target && /differ from the rest/.test(row.problem)) target.problems.push(row.problem)
    }
  }
  return out
}

// One call for every icon and, for what fails, one repair call. A spike with claude-haiku-5-5 passed 60 of 60 icons first time.
export async function drawIcons(brief: Brief, concepts: string[], rules: OwnRules, imagery: string[], ask: Ask | null): Promise<OwnDrawn> {
  const hex = brief.palette.map(c => c.hex)
  if (!ask) {
    const scripted = scriptedIcons(concepts, rules)
    return { icons: judge(scripted.icons, concepts, rules, hex), ideas: scripted.ideas, placeholder: true }
  }
  const messages: { role: 'user' | 'assistant', content: string }[] = [{ role: 'user', content: iconPrompt(brief, concepts, rules, imagery) }]
  const first = await ask(messages)
  const parsed = parseIcons(first)
  let items = parsed.icons
  let judged = judge(items, concepts, rules, hex)
  const failing = judged.filter(j => j.problems.length)
  if (failing.length) {
    messages.push({ role: 'assistant', content: first }, { role: 'user', content: repairPrompt(failing.map(f => ({ label: `${f.direction} ${f.name}`, problems: f.problems }))) })
    items = [...items, ...parseIcons(await ask(messages)).icons]
    judged = judge(items, concepts, rules, hex)
  }
  return { icons: judged, ideas: parsed.ideas, placeholder: false }
}

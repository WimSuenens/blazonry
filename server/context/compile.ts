import type { ContextSource } from '../utils/store'

export const MAX_SOURCES = 12
export const MAX_EXTRACT = 6000
// What the interviewer reads of the context in one go. The owner's own words come first.
export const MAX_COMPILED = 8000

// Where the owner stands before the interview: why the brand is needed now, what there is, and what customers know it by.
export interface Start { reason: string, existing: string, recognised: string }
const START: [keyof Start, string][] = [
  ['reason', 'Why the owner needs the brand now'],
  ['existing', 'What exists already'],
  ['recognised', 'What customers recognise the company by, so it is not given up without a word']
]
export const startGiven = (start?: Start) => !!start && START.some(([key]) => start[key].trim())

export function compileContext(sources: Pick<ContextSource, 'kind' | 'title' | 'url' | 'extract'>[], start?: Start): string {
  const ordered = [...sources].sort((a, b) => Number(b.kind === 'text') - Number(a.kind === 'text'))
  const first = START.filter(([key]) => start?.[key].trim()).map(([key, title]) => `### ${title}\n${start![key].trim()}`)
  const text = [...first, ...ordered.map(s => `### ${s.kind === 'text' ? `The owner's own words: ${s.title}` : `From the website ${s.url ?? s.title}`}\n${s.extract.trim()}`)].join('\n\n')
  return text.slice(0, MAX_COMPILED)
}

// What a recommendation may rest on: what the owner supplied, else what the owner already decided, else nothing.
export type Basis = 'context' | 'decisions' | 'none'
export const basisOf = (context: { sources: number }, decisions: number): Basis => (context.sources > 0 ? 'context' : decisions > 0 ? 'decisions' : 'none')

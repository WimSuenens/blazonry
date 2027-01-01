import type { ContextSource } from '../utils/store'

export const MAX_SOURCES = 12
export const MAX_EXTRACT = 20_000
// What is kept of a web page, and how long a summary of a document gets at most.
export const MAX_PAGE = 6000
export const MAX_SUMMARY = 6000
// What the interviewer reads of the context in one go. The owner's own words come first.
export const MAX_COMPILED = 24_000

// Where the owner stands before the interview: why the brand is needed now, what there is, and what customers know it by.
export interface Start { reason: string, existing: string, recognised: string }
const START: [keyof Start, string][] = [
  ['reason', 'Why the owner needs the brand now'],
  ['existing', 'What exists already'],
  ['recognised', 'What customers recognise the company by, so it is not given up without a word']
]
export const startGiven = (start?: Start) => !!start && START.some(([key]) => start[key].trim())

export function compileContext(sources: Pick<ContextSource, 'kind' | 'title' | 'url' | 'file' | 'extract'>[], start?: Start): string {
  const rank = (s: typeof sources[number]) => (s.kind === 'url' ? 2 : s.file ? 1 : 0)
  const ordered = [...sources].sort((a, b) => rank(a) - rank(b))
  const from = (s: typeof sources[number]) => (s.kind === 'url' ? `From the website ${s.url ?? s.title}` : s.file ? `From the owner's document ${s.title}, summarised and checked by the owner` : `The owner's own words: ${s.title}`)
  const first = START.filter(([key]) => start?.[key].trim()).map(([key, title]) => `### ${title}\n${start![key].trim()}`)
  const text = [...first, ...ordered.map(s => `### ${from(s)}\n${s.extract.trim()}`)].join('\n\n')
  return text.slice(0, MAX_COMPILED)
}

// What a recommendation may rest on: what the owner supplied, else what the owner already decided, else nothing.
export type Basis = 'context' | 'decisions' | 'none'
export const basisOf = (context: { sources: number }, decisions: number): Basis => (context.sources > 0 ? 'context' : decisions > 0 ? 'decisions' : 'none')

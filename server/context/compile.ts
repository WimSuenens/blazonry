import type { ContextSource } from '../utils/store'

export const MAX_SOURCES = 12
export const MAX_EXTRACT = 6000
// What the interviewer reads of the context in one go. The owner's own words come first.
export const MAX_COMPILED = 8000

export function compileContext(sources: Pick<ContextSource, 'kind' | 'title' | 'url' | 'extract'>[]): string {
  const ordered = [...sources].sort((a, b) => Number(b.kind === 'text') - Number(a.kind === 'text'))
  const text = ordered.map(s => `### ${s.kind === 'text' ? `The owner's own words: ${s.title}` : `From the website ${s.url ?? s.title}`}\n${s.extract.trim()}`).join('\n\n')
  return text.slice(0, MAX_COMPILED)
}

// What a recommendation may rest on: what the owner supplied, else what the owner already decided, else nothing.
export type Basis = 'context' | 'decisions' | 'none'
export const basisOf = (context: { sources: number }, decisions: number): Basis => (context.sources > 0 ? 'context' : decisions > 0 ? 'decisions' : 'none')

import { decisionsOf } from '../interview/brand'
import type { Doc } from '../interview/brand'
import { SETS, decidedStroke, loadSet, measure } from './library'
import type { LoadOptions, Measured } from './library'

export type Verdict = 'ok' | 'mismatch' | 'not-open' | 'filled'
export interface Assessment { set: (typeof SETS)[number], from: string, measured: Measured, decided: number | null, stroke: number | null, verdict: Verdict }

// What the book's Imagery decisions say about the stroke, and what the set draws with. A set that draws another stroke than
// the decision is not written into the book: the owner picks another set, or changes the decision under the change rule.
export async function assess(prefix: string, doc: Doc, options: LoadOptions = {}): Promise<Assessment & { setData: Awaited<ReturnType<typeof loadSet>>['set'] }> {
  const { set, from } = await loadSet(prefix, options)
  const known = SETS.find(s => s.prefix === prefix)!
  const measured = measure(set)
  const decided = decidedStroke(decisionsOf(doc).filter(d => d.section === 'Imagery').map(d => d.text))
  const stroke = measured.strokes[0]?.px ?? null
  const verdict: Verdict = stroke === null ? 'filled' : measured.licence !== 'open' ? 'not-open' : decided !== null && decided !== stroke ? 'mismatch' : 'ok'
  return { set: known, from, measured, decided, stroke, verdict, setData: set }
}

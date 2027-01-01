// What the comparison reads of a book, and what the owner's answers do to it.
import { createHash } from 'node:crypto'
import { decisionsOf, facts } from './brand'
import type { Doc } from './brand'
import { SAID } from './contradict'
import type { Item, Judge } from './contradict'
import { mineSections } from './plan'
import { changeDecision, brandOf } from './session'
import type { Ctx } from './session'

export function itemsOf(ctx: Ctx, doc: Doc): Item[] {
  const f = facts(doc)
  const mine = mineSections({ userId: ctx.user.id, kind: ctx.kind }, ctx.store.listAssignments(ctx.projectId))
  const said = new Set(ctx.store.listDecisionNeeds(ctx.projectId).filter(s => SAID.includes(s.need)).map(s => s.decision))
  // The name, the palette and the families also stand in fields of the book: rewording the line would leave those behind.
  const fields: Record<string, string[]> = { Naming: [f.name], Colour: f.colours.map(c => c.hex), Type: f.fonts.map(x => x.family) }
  return decisionsOf(doc).filter(d => d.section !== 'Changes').map(d => ({
    id: `D${d.n}`, section: d.section, text: d.text, said: said.has(d.n),
    locked: (ctx.kind !== 'owner' && !mine.has(d.section)) || (fields[d.section] ?? []).some(v => v && d.text.toLowerCase().includes(v.toLowerCase()))
  }))
}

// Decisions the owner said can stand together, known by their texts: another text is another question.
const together = (texts: string[]) => createHash('sha256').update(JSON.stringify(texts.map(t => t.replace(/\s+/g, ' ').trim()).sort())).digest('hex')
export const keepTogether = (ctx: Ctx, held: string[][]) => held.forEach(texts => ctx.store.holdTogether(ctx.projectId, together(texts)))
export function heldBy(ctx: Ctx): (texts: string[]) => boolean {
  const known = new Set(ctx.store.listHeldTogether(ctx.projectId))
  return texts => known.has(together(texts))
}

// A whole book is a question per decision. Not all at once: a provider has its limits.
export function atMost(limit: number, judge: Judge): Judge {
  let running = 0
  const waiting: (() => void)[] = []
  return async (input) => {
    if (running >= limit) await new Promise<void>(resolve => waiting.push(resolve))
    else running++
    try {
      return await judge(input)
    } finally {
      const next = waiting.shift()
      if (next) next()
      else running--
    }
  }
}

// What the owner chose, all of it or nothing. `was` is what the owner saw: when somebody changed a line in the meantime
// nothing is written and the answer is false. The owner's word is the approval, and a draft stays a draft.
export function settleBook(ctx: Ctx, changes: { n: number, was: string, text: string, why: string }[], held: string[][]): boolean {
  return ctx.store.transaction(() => {
    const now = new Map(decisionsOf(brandOf(ctx).doc).filter(d => d.section !== 'Changes').map(d => [d.n, d]))
    if (changes.some(c => now.get(c.n)?.text !== c.was)) return false
    for (const c of changes) changeDecision(ctx, c.n, c.text, c.why, now.get(c.n)!.status === 'approved')
    // Reworded together: none of them needs another look because of the others.
    for (const c of changes) ctx.store.clearReviews(ctx.projectId, c.n)
    keepTogether(ctx, held)
    return true
  })
}

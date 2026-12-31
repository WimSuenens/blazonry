import { decisionsOf } from '../../../interview/brand'
import { mineSections } from '../../../interview/plan'
import { brandOf, interviewState } from '../../../interview/session'

// Where the interview stands for the signed-in person, without what only the agent reads.
export default defineEventHandler((event) => {
  const ctx = interviewContext(event, requireUser(event))
  const { next, context, ...state } = interviewState(ctx)
  const decisions = decisionsOf(brandOf(ctx).doc).filter(d => d.section !== 'Changes')
  const byNumber = new Map(decisions.map(d => [d.n, d]))
  const mine = mineSections({ userId: ctx.user.id, kind: ctx.kind }, ctx.store.listAssignments(ctx.projectId))
  return {
    ...state,
    hasContext: context.sources > 0,
    access: ctx.access,
    decisions,
    // What needs another look, for the person who may say so.
    reviews: [...Map.groupBy(ctx.store.listReviews(ctx.projectId), r => r.decision)].flatMap(([n, because]) => {
      const d = byNumber.get(n)
      return d && (ctx.access === 'owner' || mine.has(d.section)) ? [{ n, section: d.section, text: d.text, because: because.map(b => ({ n: b.because, text: byNumber.get(b.because)?.text ?? null, why: b.why })) }] : []
    }),
    assumptions: ctx.store.listAssumptions(ctx.projectId),
    next: next ? { sections: next.sections, basis: next.basis, needs: [...next.needs, ...next.extras].map(n => ({ id: n.id, trait: n.trait, writes: n.writes })) } : undefined
  }
})

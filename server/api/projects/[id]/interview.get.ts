import { decisionsOf } from '../../../interview/brand'
import { brandOf, interviewState } from '../../../interview/session'

// Where the interview stands for the signed-in person, without what only the agent reads.
export default defineEventHandler((event) => {
  const ctx = interviewContext(event, requireUser(event))
  const { next, context, ...state } = interviewState(ctx)
  return {
    ...state,
    hasContext: context.sources > 0,
    access: ctx.access,
    decisions: decisionsOf(brandOf(ctx).doc).filter(d => d.section !== 'Changes'),
    assumptions: ctx.store.listAssumptions(ctx.projectId),
    next: next ? { sections: next.sections, basis: next.basis, needs: [...next.needs, ...next.extras].map(n => ({ id: n.id, trait: n.trait, writes: n.writes })) } : undefined
  }
})

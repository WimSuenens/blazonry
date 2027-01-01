import { z } from 'zod'
import { mustBeTakeable } from '../../../../comments/comments'
import { Refused, brandOf, changeDecision } from '../../../../interview/session'

// `proposal` is the comment whose text the owner takes over, as it was or reworded: it is closed with the same step.
export default defineEventHandler(async (event) => {
  const user = requireUser(event, 'owner')
  const ctx = interviewContext(event, user)
  const { text, why, proposal } = await parseBody(event, z.object({ text: z.string().min(1).max(2000), why: z.string().max(300).optional(), proposal: z.string().max(64).optional() }))
  const n = Number(getRouterParam(event, 'n'))
  try {
    ctx.store.transaction(() => {
      if (proposal) mustBeTakeable(ctx, brandOf(ctx).doc, proposal, n)
      changeDecision(ctx, n, text, why)
      if (proposal) ctx.store.closeComment(ctx.projectId, proposal, 'taken')
    })
  } catch (error) {
    if (error instanceof Refused || error instanceof Error) throw createError({ statusCode: 409, statusMessage: error.message })
    throw error
  }
  return { ok: true }
})

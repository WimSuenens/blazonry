import { z } from 'zod'
import { closeComment } from '../../../../../comments/comments'

export default defineEventHandler(async (event) => {
  requireUser(event)
  const { closed } = await parseBody(event, z.object({ closed: z.boolean() }))
  commentStep(event, (ctx, doc) => closeComment(ctx, doc, getRouterParam(event, 'commentId')!, closed))
  return { ok: true }
})

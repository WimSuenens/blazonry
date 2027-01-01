import { z } from 'zod'
import { MAX_COMMENT, editComment } from '../../../../../comments/comments'

export default defineEventHandler(async (event) => {
  requireUser(event)
  const { text } = await parseBody(event, z.object({ text: z.string().max(MAX_COMMENT) }))
  commentStep(event, (ctx, doc) => editComment(ctx, doc, getRouterParam(event, 'commentId')!, text))
  return { ok: true }
})

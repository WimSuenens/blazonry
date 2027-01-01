import { z } from 'zod'
import { MAX_COMMENT, replyTo } from '../../../../../comments/comments'

export default defineEventHandler(async (event) => {
  requireUser(event)
  const { text } = await parseBody(event, z.object({ text: z.string().max(MAX_COMMENT) }))
  return { id: commentStep(event, (ctx, doc) => replyTo(ctx, doc, getRouterParam(event, 'commentId')!, text)) }
})

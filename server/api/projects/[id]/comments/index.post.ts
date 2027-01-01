import { z } from 'zod'
import { MAX_COMMENT, addComment } from '../../../../comments/comments'

export default defineEventHandler(async (event) => {
  requireUser(event)
  const input = await parseBody(event, z.object({ decision: z.number().int().nullable(), kind: z.enum(['comment', 'proposal']), text: z.string().max(MAX_COMMENT), seen: z.string().max(2000).optional() }))
  return { id: commentStep(event, (ctx, doc) => addComment(ctx, doc, input)) }
})

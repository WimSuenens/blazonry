import { z } from 'zod'
import { Refused, reviewDecision } from '../../../../../interview/session'

// A decision that needs another look: it still holds, or it gets a new text.
export default defineEventHandler(async (event) => {
  const ctx = interviewContext(event, requireUser(event))
  const { text } = await parseBody(event, z.object({ text: z.string().trim().min(1).max(2000).optional() }))
  try {
    reviewDecision(ctx, Number(getRouterParam(event, 'n')), text)
  } catch (error) {
    if (error instanceof Refused) throw createError({ statusCode: 409, statusMessage: error.message })
    throw error
  }
  return { ok: true }
})

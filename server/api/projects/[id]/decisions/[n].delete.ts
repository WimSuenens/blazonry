import { z } from 'zod'
import { dropDecision } from '../../../../interview/session'

export default defineEventHandler(async (event) => {
  const user = requireUser(event, 'owner')
  const ctx = interviewContext(event, user)
  const { why } = await parseBody(event, z.object({ why: z.string().max(300).optional() }))
  const n = Number(getRouterParam(event, 'n'))
  try {
    dropDecision(ctx, n, why)
  } catch (error) {
    throw createError({ statusCode: 409, statusMessage: (error as Error).message })
  }
  return { ok: true }
})

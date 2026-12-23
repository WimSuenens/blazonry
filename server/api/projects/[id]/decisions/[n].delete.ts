import { z } from 'zod'
import { removeDecision } from '../../../../interview/brand'
import { editBook } from '../../../../interview/session'

export default defineEventHandler(async (event) => {
  const user = requireUser(event, 'owner')
  const ctx = interviewContext(event, user)
  const { why } = await parseBody(event, z.object({ why: z.string().max(300).optional() }))
  const n = Number(getRouterParam(event, 'n'))
  try {
    editBook(ctx, doc => removeDecision(doc, n, why))
  } catch (error) {
    throw createError({ statusCode: 409, statusMessage: (error as Error).message })
  }
  return { ok: true }
})

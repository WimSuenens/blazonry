import { z } from 'zod'
import { editDecision } from '../../../../interview/brand'
import { Refused, editBook } from '../../../../interview/session'

export default defineEventHandler(async (event) => {
  const user = requireUser(event, 'owner')
  const ctx = interviewContext(event, user)
  const { text, why } = await parseBody(event, z.object({ text: z.string().min(1).max(2000), why: z.string().max(300).optional() }))
  const n = Number(getRouterParam(event, 'n'))
  try {
    editBook(ctx, doc => editDecision(doc, n, text, why))
  } catch (error) {
    if (error instanceof Refused || error instanceof Error) throw createError({ statusCode: 409, statusMessage: error.message })
    throw error
  }
  return { ok: true }
})

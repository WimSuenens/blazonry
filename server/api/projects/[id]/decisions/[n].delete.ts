import { removeDecision } from '../../../../interview/brand'
import { editBook } from '../../../../interview/session'

export default defineEventHandler((event) => {
  const user = requireUser(event, 'owner')
  const ctx = interviewContext(event, user)
  const n = Number(getRouterParam(event, 'n'))
  try {
    editBook(ctx, doc => removeDecision(doc, n))
  } catch (error) {
    throw createError({ statusCode: 409, statusMessage: (error as Error).message })
  }
  return { ok: true }
})

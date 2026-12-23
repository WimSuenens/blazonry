import { z } from 'zod'
import { approveDecisions } from '../../../interview/brand'
import { editBook } from '../../../interview/session'

// The owner's word: approve some decisions, or every draft at once. Nothing else approves anything.
export default defineEventHandler(async (event) => {
  const user = requireUser(event, 'owner')
  const ctx = interviewContext(event, user)
  const { decisions } = await parseBody(event, z.object({ decisions: z.union([z.literal('all'), z.array(z.number().int().positive()).min(1).max(200)]) }))
  let approved: number[] = []
  try {
    editBook(ctx, (doc) => {
      approved = approveDecisions(doc, decisions)
    })
  } catch (error) {
    throw createError({ statusCode: 409, statusMessage: (error as Error).message })
  }
  return { ok: true, approved }
})

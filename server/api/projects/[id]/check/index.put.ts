import { z } from 'zod'
import { settleBook } from '../../../../interview/check-book'

// How the owner solved what the check found.
export default defineEventHandler(async (event) => {
  const user = requireUser(event, 'owner')
  const ctx = interviewContext(event, user)
  if (ctx.access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner checks the brand book.' })
  const text = z.string().max(2000)
  const { changes, held } = await parseBody(event, z.object({
    changes: z.array(z.object({ n: z.number().int(), was: text, text, why: z.string().trim().min(1).max(300) })).max(20).default([]),
    held: z.array(z.array(text).min(1).max(3)).max(20).default([])
  }))
  let written
  try {
    written = settleBook(ctx, changes, held)
  } catch (error) {
    if (error instanceof Error) throw createError({ statusCode: 409, statusMessage: error.message })
    throw error
  }
  if (!written) throw createError({ statusCode: 409, statusMessage: 'The brand book changed in the meantime. Check it again.' })
  return { ok: true }
})

import { z } from 'zod'
import { LANGUAGES } from '../../../../interview/translate'
import { Refused, changeLanguage } from '../../../../interview/session'

// The owner gives the brand book another language. A book with decisions comes with a text for each of them.
export default defineEventHandler(async (event) => {
  const user = requireUser(event, 'owner')
  const ctx = interviewContext(event, user)
  if (ctx.access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner changes the language of the brand book.' })
  const { language, lines } = await parseBody(event, z.object({
    language: z.enum(LANGUAGES),
    lines: z.array(z.object({ n: z.number().int(), was: z.string().max(2000), text: z.string().trim().min(1).max(2000) })).max(500).default([])
  }))
  let written
  try {
    written = changeLanguage(ctx, language, lines)
  } catch (error) {
    if (error instanceof Refused) throw createError({ statusCode: 409, statusMessage: error.message })
    throw error
  }
  if (!written) throw createError({ statusCode: 409, statusMessage: 'The brand book changed in the meantime. Ask for the translation again.' })
  return { ok: true }
})

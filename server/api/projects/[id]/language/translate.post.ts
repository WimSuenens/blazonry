import { z } from 'zod'
import { LANGUAGES, translateBook } from '../../../../interview/translate'
import { brandOf } from '../../../../interview/session'
import { translatorFor } from '../../../../utils/translator'

// The decisions of the book in another language, for the owner to read beside the old ones. It writes nothing.
export default defineEventHandler(async (event) => {
  const user = requireUser(event, 'owner')
  limit(event, 'translate', 6, 60_000)
  const ctx = interviewContext(event, user)
  if (ctx.access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner changes the language of the brand book.' })
  const { language } = await parseBody(event, z.object({ language: z.enum(LANGUAGES) }))
  const ask = translatorFor(await modelForRun(user.id))
  try {
    return { lines: await translateBook(brandOf(ctx).doc, language, ask) }
  } catch {
    throw createError({ statusCode: 502, statusMessage: 'The model did not answer. Try again in a minute.' })
  }
})

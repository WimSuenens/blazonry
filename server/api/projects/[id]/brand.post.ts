import { z } from 'zod'
import { decisionsOf } from '../../../interview/brand'
import { brandOf, importBook } from '../../../interview/session'

// Replace the brand book with a brand.md the owner brings. A file that fails the checks of the format is refused with
// its errors and their line numbers, and nothing changes. A book that already holds decisions is replaced only when
// the owner says so.
export default defineEventHandler(async (event) => {
  const user = requireUser(event, 'owner')
  const ctx = interviewContext(event, user)
  if (ctx.access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner imports a brand book.' })
  const { text, replace } = await parseBody(event, z.object({ text: z.string().min(1).max(500_000), replace: z.boolean().default(false) }))
  if (!replace && decisionsOf(brandOf(ctx).doc).length) throw createError({ statusCode: 409, statusMessage: 'This brand book already holds decisions. Confirm that you want to replace it.' })
  const result = importBook(ctx, text)
  if (result.issues.length) throw createError({ statusCode: 422, statusMessage: 'The file is not a valid brand.md.', data: result })
  return { ok: true, warnings: result.warnings }
})

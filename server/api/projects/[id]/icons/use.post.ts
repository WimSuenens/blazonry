import { z } from 'zod'
import { brandOf, editBook } from '../../../../interview/session'
import { NotMeasured, licenceText, specimensOf } from '../../../../icons/library'
import { assess } from '../../../../icons/assess'
import { setLibraryItem } from '../../../../presentation/project-icons'

// The owner chooses a set. It is measured again here, and written into the book only when it is an open outline set that
// draws the stroke the decisions name. The specimens and the licence text are kept with the project at this moment.
export default defineEventHandler(async (event) => {
  const user = requireUser(event, 'owner')
  limit(event, 'icons-use', 10, 60_000)
  const ctx = interviewContext(event, user)
  const { access } = loadProject(event, user)
  if (access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner chooses the set.' })
  const { prefix } = await parseBody(event, z.object({ prefix: z.string().min(1).max(40) }))
  let result
  try {
    result = await assess(prefix, brandOf(ctx).doc)
  } catch (error) {
    if (error instanceof NotMeasured) throw createError({ statusCode: 422, statusMessage: `The set was not measured: ${error.message}.` })
    throw error
  }
  const { set, measured, stroke, decided, verdict, setData, from } = result
  if (verdict === 'filled') throw createError({ statusCode: 422, statusMessage: `${set.name} is drawn with filled shapes: a stroke width cannot be measured.` })
  if (verdict === 'not-open') throw createError({ statusCode: 422, statusMessage: `${set.name} has the licence ${measured.spdx ?? 'unknown'}, which is not an open one. It is never copied into a file.` })
  if (verdict === 'mismatch') throw createError({ statusCode: 409, statusMessage: `${set.name} draws with ${stroke} px, and the Imagery decisions say ${decided} px. Choose another set, or change the decision.`, data: { measured: stroke, decided } })
  let text: string | null = null
  try {
    text = await licenceText(setData.info)
  } catch {
    text = null
  }
  const specimens = specimensOf(setData)
  ctx.store.transaction(() => {
    ctx.store.putFile(ctx.projectId, 'icon-set', prefix, { name: `LICENSE-${prefix}.txt`, meta: { set: set.name, spdx: measured.spdx, specimens, measured, from }, data: Buffer.from(text ?? '', 'utf8') })
    editBook(ctx, doc => setLibraryItem(doc, { set: set.name, source: set.source, size: String(measured.grid), stroke: String(stroke) }))
  })
  return { ok: true, licenceText: text !== null }
})

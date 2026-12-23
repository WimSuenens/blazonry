import { z } from 'zod'
import { TYPES, layoutOf } from '../../../../templates/layouts'

// The owner picks a layout for a type, with a comment. The comment is kept in the record (`templates.md`) for whoever finishes
// the template; the layout does not change by itself.
export default defineEventHandler(async (event) => {
  const user = requireUser(event, 'owner')
  const { project, access } = loadProject(event, user)
  if (access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner chooses templates.' })
  const { type, layout, note } = await parseBody(event, z.object({ type: z.enum(TYPES), layout: z.string().max(4), note: z.string().max(500).default('') }))
  if (!layoutOf(type, layout)) throw createError({ statusCode: 422, statusMessage: 'That layout does not exist for this template.' })
  useStore().putFile(project.id, 'template', type, { name: `${type}.json`, meta: { layout, note: note.trim() }, data: Buffer.alloc(0) })
  return { ok: true }
})

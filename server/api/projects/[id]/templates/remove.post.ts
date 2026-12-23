import { z } from 'zod'
import { TYPES } from '../../../../templates/layouts'

export default defineEventHandler(async (event) => {
  const user = requireUser(event, 'owner')
  const { project, access } = loadProject(event, user)
  if (access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner removes templates.' })
  const { type } = await parseBody(event, z.object({ type: z.enum(TYPES) }))
  useStore().deleteFile(project.id, 'template', type)
  return { ok: true }
})

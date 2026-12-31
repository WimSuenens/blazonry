import { z } from 'zod'

const line = z.string().trim().max(1000)

// Why the brand is needed now, what there is already, and what customers recognise.
export default defineEventHandler(async (event) => {
  const user = requireUser(event, 'owner')
  const { project, access } = loadProject(event, user)
  if (access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner adds context.' })
  useStore().setStart(project.id, await parseBody(event, z.object({ reason: line, existing: line, recognised: line })))
  return { ok: true }
})

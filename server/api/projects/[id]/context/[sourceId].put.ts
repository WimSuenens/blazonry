import { z } from 'zod'
import { MAX_EXTRACT } from '../../../../context/compile'

// The owner corrects what Blazonry took from a source: the interviewer reads this text and nothing else of it.
export default defineEventHandler(async (event) => {
  const user = requireUser(event, 'owner')
  const { project, access } = loadProject(event, user)
  if (access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner changes context.' })
  const { extract } = await parseBody(event, z.object({ extract: z.string().trim().min(1).max(MAX_EXTRACT) }))
  const store = useStore()
  const id = getRouterParam(event, 'sourceId')!
  if (!store.getContext(project.id, id)) throw createError({ statusCode: 404, statusMessage: 'No such source.' })
  store.updateContext(project.id, id, extract)
  return { ok: true }
})

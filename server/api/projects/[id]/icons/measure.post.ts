import { z } from 'zod'
import { brandOf } from '../../../../interview/session'
import { NotMeasured } from '../../../../icons/library'
import { assess } from '../../../../icons/assess'

// Measures one offered set: its stroke, its licence, and what the Imagery decisions say. Nothing is saved. A set that is
// not installed is read from jsDelivr, and only the set's name leaves this machine; the page says so before it asks.
export default defineEventHandler(async (event) => {
  const user = requireUser(event, 'owner')
  limit(event, 'icons-measure', 10, 60_000)
  const { project, access } = loadProject(event, user)
  if (access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner measures a set.' })
  const { prefix } = await parseBody(event, z.object({ prefix: z.string().min(1).max(40) }))
  const { doc } = brandOf({ store: useStore(), projectId: project.id, projectName: project.name })
  try {
    const { setData: _set, ...result } = await assess(prefix, doc)
    return result
  } catch (error) {
    if (error instanceof NotMeasured) return { measured: null, reason: error.message }
    throw error
  }
})

import { z } from 'zod'
import { SECTION_ORDER } from '../../../../interview/bank'

// The owner hands a section to a collaborator of the project. Only the owner does.
export default defineEventHandler(async (event) => {
  const user = requireUser(event, 'owner')
  const { project, access } = loadProject(event, user)
  if (access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner hands out sections.' })
  const section = getRouterParam(event, 'section')!
  if (!SECTION_ORDER.some(s => s.section === section)) throw createError({ statusCode: 404, statusMessage: 'No such section.' })
  const { userId } = await parseBody(event, z.object({ userId: z.string().min(1) }))
  const store = useStore()
  if (!store.isMember(project.id, userId)) throw createError({ statusCode: 400, statusMessage: 'That person is not a collaborator of this project.' })
  store.assignSection(project.id, section, userId)
  return { ok: true }
})

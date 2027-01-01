import { z } from 'zod'

// This person has the comments in front of them, up to the newest one their page got. One that comes in after that stays
// new. It says nothing about the project, so the administrator with a grant has a mark of their own too.
export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  const { project } = loadProject(event, user)
  const { until } = await parseBody(event, z.object({ until: z.iso.datetime() }))
  useStore().seeComments(project.id, user.id, until)
  return { ok: true }
})

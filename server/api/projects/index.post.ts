import { z } from 'zod'

export default defineEventHandler(async (event) => {
  const user = requireUser(event, 'owner')
  const { name } = await parseBody(event, z.object({ name: z.string().trim().min(1).max(100) }))
  const project = useStore().createProject(user.id, name)
  return { id: project.id, name: project.name }
})

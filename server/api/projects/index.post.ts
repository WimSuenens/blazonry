import { z } from 'zod'
import { skeleton } from '../../interview/brand'

// A new project starts with an empty brand book in the language the owner chooses.
export default defineEventHandler(async (event) => {
  const user = requireUser(event, 'owner')
  const { name, language } = await parseBody(event, z.object({ name: z.string().trim().min(1).max(100), language: z.enum(['en', 'nl', 'fr']).default('en') }))
  const store = useStore()
  const project = store.transaction(() => {
    const created = store.createProject(user.id, name)
    store.saveBrand(created.id, skeleton(name, language), 0)
    return created
  })
  return { id: project.id, name: project.name }
})

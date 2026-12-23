import { brandOf } from '../../../interview/session'
import { bundle } from '../../../presentation/bundle'

// The folder branding/ as one zip. Whoever may read the project may download it.
export default defineEventHandler((event) => {
  const user = requireUser(event)
  const { project } = loadProject(event, user)
  const store = useStore()
  const { doc } = brandOf({ store, projectId: project.id, projectName: project.name })
  const { file, name } = bundle(store, project.id, doc)
  setHeader(event, 'content-type', 'application/zip')
  setHeader(event, 'content-disposition', `attachment; filename="${name}"`)
  setHeader(event, 'cache-control', 'no-store')
  return file
})

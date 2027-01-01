import { brandOf } from '../../../../../interview/session'
import { markKey, markOf, markSize, markSvg } from '../../../../../presentation/project-mark'
import { primaryLogo } from '../../../../../presentation/project-logo'

// The drawing the browser of the owner still has to turn into an image, or null when there is nothing to do.
export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  limit(event, 'mark', 60)
  const { project, access } = loadProject(event, user)
  const store = useStore()
  const { doc } = brandOf({ store, projectId: project.id, projectName: project.name })
  const key = markKey(store, project.id, doc)
  if (access !== 'owner' || !key || markOf(store, project.id, doc)) return { todo: null }
  const svg = await markSvg(store, project.id, doc)
  return { todo: svg ? { key, svg, ...markSize(primaryLogo(store, project.id)!)! } : null }
})

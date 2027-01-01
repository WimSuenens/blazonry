import { commentsOf } from '../../../../comments/comments'
import { brandOf } from '../../../../interview/session'

// Everybody who may read the project reads the comments, the administrator with a grant included.
export default defineEventHandler((event) => {
  const user = requireUser(event)
  const { project, access } = loadProject(event, user)
  const store = useStore()
  const { doc } = brandOf({ store, projectId: project.id, projectName: project.name })
  return commentsOf({ store, projectId: project.id, ownerId: project.ownerId, doc, viewer: { id: user.id, may: access === 'admin-read' ? 'read' : access } })
})

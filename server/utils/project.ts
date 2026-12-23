import type { H3Event } from 'h3'
import { projectAccess } from './access'
import type { ProjectAccess } from './access'
import { useStore } from './db'
import type { Project, User } from './store'

// The project of the route and what the signed-in user may do with it. No access answers "not found": a project
// that is not yours does not show that it exists.
export function loadProject(event: H3Event, user: User): { project: Project, access: ProjectAccess } {
  const store = useStore()
  const project = store.getProject(getRouterParam(event, 'id')!)
  const access = project ? projectAccess(user, project, { isMember: store.isMember(project.id, user.id), adminGrantActive: store.adminGrantActive(project.id) }) : null
  if (!project || !access) throw createError({ statusCode: 404, statusMessage: 'Project not found' })
  return { project, access }
}

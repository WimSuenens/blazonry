import type { H3Event } from 'h3'
import { brandOf } from '../interview/session'
import type { Ctx } from '../interview/session'
import type { User } from './store'

// The interview of the project in the route, for the signed-in person. The owner interviews the whole book, a
// collaborator the sections handed to them; the administrator, who reads with permission, does not interview.
export function interviewContext(event: H3Event, user: User): Ctx & { access: 'owner' | 'member' } {
  const { project, access } = loadProject(event, user)
  if (access === 'admin-read') throw createError({ statusCode: 403, statusMessage: 'You read this project with the owner\'s permission. You cannot interview.' })
  const ctx = { store: useStore(), projectId: project.id, projectName: project.name, user: { id: user.id, name: user.name }, kind: access === 'owner' ? 'owner' as const : 'member' as const }
  brandOf(ctx)
  return { ...ctx, access: ctx.kind }
}

import type { H3Event } from 'h3'
import type { Doc } from '../interview/brand'
import { brandOf } from '../interview/session'
import type { Ctx } from '../interview/session'

// One step in the comments of the project in the route, by its owner or a member. The administrator only reads.
export function commentStep<T>(event: H3Event, work: (ctx: Ctx, doc: Doc) => T): T {
  const user = requireUser(event)
  const { project, access } = loadProject(event, user)
  if (access === 'admin-read') throw createError({ statusCode: 403, statusMessage: 'You read this project with the owner\'s permission. You cannot comment.' })
  const ctx: Ctx = { store: useStore(), projectId: project.id, projectName: project.name, user: { id: user.id, name: user.name }, kind: access }
  try {
    return work(ctx, brandOf(ctx).doc)
  } catch (error) {
    throw createError({ statusCode: 409, statusMessage: (error as Error).message })
  }
}

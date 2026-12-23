import { z } from 'zod'

const input = z.object({ email: z.string().email(), projectId: z.string().optional() })

// The admin invites owners. An owner invites a collaborator into one of their own projects.
export default defineEventHandler(async (event) => {
  const user = requireUser(event, 'admin', 'owner')
  const { email, projectId } = await parseBody(event, input)
  const role = invitableRole(user)!
  const store = useStore()
  if (role === 'collaborator') {
    const project = projectId ? store.getProject(projectId) : undefined
    if (!project || project.ownerId !== user.id) throw createError({ statusCode: 404, statusMessage: 'Project not found' })
  }
  try {
    const { invitation, token } = store.createInvitation({ kind: 'invite', email, role, projectId: role === 'collaborator' ? projectId : undefined, invitedBy: user.id })
    // The link is shown once; only its hash is kept.
    return { id: invitation.id, email, role, expiresAt: invitation.expiresAt, link: `${relyingParty(event).origin}/invite/${token}` }
  } catch (error) {
    if (error instanceof Conflict) throw createError({ statusCode: 409, statusMessage: 'This email address already has an account.' })
    throw error
  }
})

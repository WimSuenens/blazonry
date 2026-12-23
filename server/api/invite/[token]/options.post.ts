import { z } from 'zod'

const input = z.object({ name: z.string().trim().min(1).max(100).optional() })

export default defineEventHandler(async (event) => {
  limit(event, 'invite', 30)
  const { name } = await parseBody(event, input)
  const store = useStore()
  const invitation = store.openInvitation(getRouterParam(event, 'token')!)
  if (!invitation) throw createError({ statusCode: 404, statusMessage: 'This invitation is not valid any more.' })
  if (invitation.kind === 'recovery') {
    const user = store.getUser(invitation.userId!)!
    return registrationOptions(event, 'invite', user, { invitationId: invitation.id }, store.listCredentials(user.id))
  }
  if (!name) throw createError({ statusCode: 400, statusMessage: 'Tell us your name.' })
  const id = crypto.randomUUID()
  return registrationOptions(event, 'invite', { id, email: invitation.email, name }, { invitationId: invitation.id, id, name })
})

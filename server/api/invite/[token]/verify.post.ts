import { z } from 'zod'

const input = z.object({ response: z.object({ id: z.string() }).passthrough() })

export default defineEventHandler(async (event) => {
  limit(event, 'invite', 30)
  const { response } = await parseBody(event, input)
  const store = useStore()
  const invitation = store.openInvitation(getRouterParam(event, 'token')!)
  if (!invitation) throw createError({ statusCode: 404, statusMessage: 'This invitation is not valid any more.' })
  const { payload, credential } = await verifyRegistration(event, 'invite', response as never)
  const { invitationId, id, name } = payload as { invitationId: string, id?: string, name?: string }
  if (invitationId !== invitation.id) throw createError({ statusCode: 400, statusMessage: 'The passkey request does not match this invitation.' })

  const user = store.transaction(() => {
    const target = invitation.kind === 'recovery'
      ? store.getUser(invitation.userId!)!
      : store.createUser({ id, email: invitation.email, name: name!, role: invitation.role! })
    store.addCredential({ ...credential, userId: target.id, label: invitation.kind === 'recovery' ? 'Recovered passkey' : 'First passkey' })
    if (invitation.projectId) store.addMember(invitation.projectId, target.id)
    store.markAccepted(invitation.id)
    return target
  })
  startSession(event, user.id)
  return { id: user.id, email: user.email, name: user.name, role: user.role }
})

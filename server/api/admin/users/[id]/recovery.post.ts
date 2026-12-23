// A user who lost every passkey gets a link to register a new one. The admin hands it over by a channel of its own.
export default defineEventHandler((event) => {
  const admin = requireUser(event, 'admin')
  const store = useStore()
  const user = store.getUser(getRouterParam(event, 'id')!)
  if (!user) throw createError({ statusCode: 404, statusMessage: 'User not found' })
  const { invitation, token } = store.createInvitation({ kind: 'recovery', email: user.email, userId: user.id, invitedBy: admin.id })
  return { id: invitation.id, email: user.email, expiresAt: invitation.expiresAt, link: `${relyingParty(event).origin}/invite/${token}` }
})

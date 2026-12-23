export default defineEventHandler((event) => {
  const user = requireUser(event, 'admin', 'owner')
  const store = useStore()
  const invitation = store.getInvitation(getRouterParam(event, 'id')!)
  if (!invitation || invitation.invitedBy !== user.id) throw createError({ statusCode: 404, statusMessage: 'Invitation not found' })
  store.revokeInvitation(invitation.id)
  return { ok: true }
})

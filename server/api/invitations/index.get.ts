export default defineEventHandler((event) => {
  const user = requireUser(event, 'admin', 'owner')
  const store = useStore()
  return store.listInvitations(user.id).map(i => ({
    id: i.id, kind: i.kind, email: i.email, role: i.role, projectId: i.projectId,
    status: i.acceptedAt ? 'accepted' : i.revokedAt ? 'revoked' : new Date(i.expiresAt) < new Date() ? 'expired' : 'open',
    expiresAt: i.expiresAt
  }))
})

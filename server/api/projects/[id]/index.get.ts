export default defineEventHandler((event) => {
  const user = requireUser(event)
  const { project, access } = loadProject(event, user)
  const store = useStore()
  const owner = store.getUser(project.ownerId)!
  return {
    id: project.id,
    name: project.name,
    createdAt: project.createdAt,
    access,
    owner: { name: owner.name },
    members: store.listMembers(project.id).map(m => ({ id: m.id, name: m.name, email: access === 'owner' ? m.email : undefined })),
    adminGrant: access === 'owner' || access === 'admin-read' ? store.adminGrantActive(project.id) : undefined,
    invitations: access === 'owner' ? store.listInvitations(user.id).filter(i => i.projectId === project.id).map(i => ({ id: i.id, email: i.email, status: i.acceptedAt ? 'accepted' : i.revokedAt ? 'revoked' : new Date(i.expiresAt) < new Date() ? 'expired' : 'open' })) : undefined
  }
})

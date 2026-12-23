// What a person sees before accepting: who the invitation is for and what it gives. Nothing else.
export default defineEventHandler((event) => {
  limit(event, 'invite', 30)
  const store = useStore()
  const invitation = store.openInvitation(getRouterParam(event, 'token')!)
  if (!invitation) throw createError({ statusCode: 404, statusMessage: 'This invitation is not valid any more.' })
  const project = invitation.projectId ? store.getProject(invitation.projectId) : undefined
  const existing = invitation.userId ? store.getUser(invitation.userId) : undefined
  return { kind: invitation.kind, email: invitation.email, role: invitation.role ?? existing?.role, name: existing?.name ?? null, project: project?.name ?? null }
})

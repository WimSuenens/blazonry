// The owner takes a section back, or the collaborator who holds it hands it back.
export default defineEventHandler((event) => {
  const user = requireUser(event)
  const { project, access } = loadProject(event, user)
  const section = getRouterParam(event, 'section')!
  const store = useStore()
  const holder = store.listAssignments(project.id).find(a => a.section === section)
  if (!holder) return { ok: true }
  if (access !== 'owner' && holder.userId !== user.id) throw createError({ statusCode: 403, statusMessage: 'This section is not yours to hand back.' })
  store.unassignSection(project.id, section)
  return { ok: true }
})

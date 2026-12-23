export default defineEventHandler((event) => {
  const user = requireUser(event, 'owner')
  const { project, access } = loadProject(event, user)
  if (!canManageProject(access)) throw createError({ statusCode: 403, statusMessage: 'Only the owner can do this.' })
  useStore().revokeAdmin(project.id)
  return { adminGrant: false }
})

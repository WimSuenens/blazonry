// The owner lets the admin read this project: read-only, until the owner takes it back.
export default defineEventHandler((event) => {
  const user = requireUser(event, 'owner')
  const { project, access } = loadProject(event, user)
  if (!canManageProject(access)) throw createError({ statusCode: 403, statusMessage: 'Only the owner can do this.' })
  useStore().grantAdmin(project.id, user.id)
  return { adminGrant: true }
})

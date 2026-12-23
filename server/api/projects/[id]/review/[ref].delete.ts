export default defineEventHandler((event) => {
  const user = requireUser(event, 'owner')
  const { project, access } = loadProject(event, user)
  if (access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner removes a review.' })
  useStore().deleteFile(project.id, 'review', getRouterParam(event, 'ref')!)
  return { ok: true }
})

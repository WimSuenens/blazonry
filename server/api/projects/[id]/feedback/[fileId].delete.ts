export default defineEventHandler((event) => {
  const user = requireUser(event, 'owner')
  const { project, access } = loadProject(event, user)
  if (access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner removes feedback.' })
  if (!useStore().deleteFeedbackFile(project.id, getRouterParam(event, 'fileId')!)) throw createError({ statusCode: 404, statusMessage: 'No such file.' })
  return { ok: true }
})

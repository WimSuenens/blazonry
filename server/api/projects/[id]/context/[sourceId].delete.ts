export default defineEventHandler((event) => {
  const user = requireUser(event, 'owner')
  const { project, access } = loadProject(event, user)
  if (access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner removes context.' })
  const store = useStore()
  const id = getRouterParam(event, 'sourceId')!
  if (!store.getContext(project.id, id)) throw createError({ statusCode: 404, statusMessage: 'No such source.' })
  store.deleteContext(project.id, id)
  return { ok: true }
})

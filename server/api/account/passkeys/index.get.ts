export default defineEventHandler((event) => {
  const user = requireUser(event)
  return useStore().listCredentials(user.id).map(c => ({ id: c.id, label: c.label, createdAt: c.createdAt }))
})

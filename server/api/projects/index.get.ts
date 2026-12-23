export default defineEventHandler((event) => {
  const user = requireUser(event)
  return useStore().listProjectsFor(user).map(p => ({ id: p.id, name: p.name, createdAt: p.createdAt, mine: p.ownerId === user.id }))
})

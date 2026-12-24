export default defineEventHandler((event) => {
  const user = requireUser(event)
  const store = useStore()
  return store.listProjectsFor(user).map(p => ({ id: p.id, name: p.name, createdAt: p.createdAt, mine: p.ownerId === user.id, shield: shieldOf(store, p) }))
})

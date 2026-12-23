export default defineEventHandler((event) => {
  const user = currentUser(event)
  return {
    setupNeeded: !useStore().adminExists(),
    user: user ? { id: user.id, email: user.email, name: user.name, role: user.role } : null
  }
})

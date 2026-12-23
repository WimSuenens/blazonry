// The admin's view of the people: who they are and whether a key slot is set. The key itself is never in a response.
export default defineEventHandler((event) => {
  requireUser(event, 'admin')
  return useStore().listUsers().map(u => ({ id: u.id, email: u.email, name: u.name, role: u.role, disabled: u.disabledAt !== null, passkeys: u.passkeys, hasKey: u.hasKey }))
})

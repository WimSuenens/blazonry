export default defineEventHandler((event) => {
  const user = requireUser(event)
  return registrationOptions(event, 'account', user, { userId: user.id }, useStore().listCredentials(user.id))
})

export default defineEventHandler((event) => {
  const user = requireUser(event)
  if (!useStore().deleteCredential(user.id, getRouterParam(event, 'id')!)) throw createError({ statusCode: 409, statusMessage: 'You cannot remove your last passkey.' })
  return { ok: true }
})

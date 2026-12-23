import { z } from 'zod'

export default defineEventHandler(async (event) => {
  const admin = requireUser(event, 'admin')
  const { disabled } = await parseBody(event, z.object({ disabled: z.boolean() }))
  const store = useStore()
  const user = store.getUser(getRouterParam(event, 'id')!)
  if (!user) throw createError({ statusCode: 404, statusMessage: 'User not found' })
  if (user.id === admin.id) throw createError({ statusCode: 409, statusMessage: 'The admin cannot disable itself.' })
  store.setDisabled(user.id, disabled)
  return { ok: true }
})

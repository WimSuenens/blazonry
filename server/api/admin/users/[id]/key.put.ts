import { z } from 'zod'

// The admin sets the provider key one user's model calls run with. It is sealed on arrival and cannot be read back.
export default defineEventHandler(async (event) => {
  const admin = requireUser(event, 'admin')
  const { key } = await parseBody(event, z.object({ key: z.string().trim().min(8).max(500) }))
  const store = useStore()
  const user = store.getUser(getRouterParam(event, 'id')!)
  if (!user) throw createError({ statusCode: 404, statusMessage: 'User not found' })
  store.setKeySlot(user.id, sealKey(installationSecret(), user.id, key), admin.id)
  return { hasKey: true }
})

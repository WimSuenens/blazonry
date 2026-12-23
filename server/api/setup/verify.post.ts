import { z } from 'zod'

const input = z.object({ response: z.object({ id: z.string() }).passthrough() })

export default defineEventHandler(async (event) => {
  limit(event, 'setup', 10)
  const { response } = await parseBody(event, input)
  const { payload, credential } = await verifyRegistration(event, 'setup', response as never)
  const { id, email, name } = payload as { id: string, email: string, name: string }
  const store = useStore()
  let user
  try {
    user = store.transaction(() => {
      const created = store.createUser({ id, email, name, role: 'admin' })
      store.addCredential({ ...credential, userId: created.id, label: 'First passkey' })
      return created
    })
  } catch (error) {
    if (error instanceof Conflict) throw createError({ statusCode: 409, statusMessage: 'This installation already has an admin.' })
    throw error
  }
  startSession(event, user.id)
  return { id: user.id, email: user.email, name: user.name, role: user.role }
})

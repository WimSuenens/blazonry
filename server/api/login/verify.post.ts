import { z } from 'zod'

const input = z.object({ response: z.object({ id: z.string() }).passthrough() })

export default defineEventHandler(async (event) => {
  limit(event, 'login', 60)
  const { response } = await parseBody(event, input)
  const user = await verifyAuthentication(event, response as never)
  startSession(event, user.id)
  return { id: user.id, email: user.email, name: user.name, role: user.role }
})

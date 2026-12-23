import { z } from 'zod'

const input = z.object({ email: z.string().email(), name: z.string().trim().min(1).max(100), token: z.string().min(1) })

export default defineEventHandler(async (event) => {
  limit(event, 'setup', 10)
  const { email, name, token } = await parseBody(event, input)
  if (useStore().adminExists()) throw createError({ statusCode: 409, statusMessage: 'This installation already has an admin.' })
  if (!safeEqual(token, setupToken())) throw createError({ statusCode: 403, statusMessage: 'The setup token is not right.' })
  const id = crypto.randomUUID()
  return registrationOptions(event, 'setup', { id, email, name }, { id, email, name })
})

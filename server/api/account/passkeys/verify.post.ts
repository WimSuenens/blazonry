import { z } from 'zod'

const input = z.object({ response: z.object({ id: z.string() }).passthrough(), label: z.string().trim().max(60).optional() })

export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  const { response, label } = await parseBody(event, input)
  const { payload, credential } = await verifyRegistration(event, 'account', response as never)
  if ((payload as { userId: string }).userId !== user.id) throw createError({ statusCode: 400, statusMessage: 'The passkey request is not yours.' })
  useStore().addCredential({ ...credential, userId: user.id, label: label || 'Passkey' })
  return { ok: true }
})

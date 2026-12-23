import { z } from 'zod'

export default defineEventHandler(async (event) => {
  requireUser(event, 'admin')
  const { fallbackToInstallationKey } = await parseBody(event, z.object({ fallbackToInstallationKey: z.boolean() }))
  useStore().setSetting(FALLBACK_SETTING, String(fallbackToInstallationKey))
  return { fallbackToInstallationKey }
})

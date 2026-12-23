export default defineEventHandler((event) => {
  requireUser(event, 'admin')
  return { fallbackToInstallationKey: fallbackEnabled() }
})

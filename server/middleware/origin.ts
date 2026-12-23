// A browser tells which site sent a request that changes something. Cookies are SameSite=Lax already; this closes the
// rest: a changing request to the API must come from this installation's own origin, or from a client that sends none.
export default defineEventHandler((event) => {
  if (!event.path.startsWith('/api/') || ['GET', 'HEAD', 'OPTIONS'].includes(event.method)) return
  const origin = getHeader(event, 'origin')
  if (!origin) return
  const url = getRequestURL(event, { xForwardedHost: true, xForwardedProto: true })
  const allowed = process.env.BLAZONRY_ORIGIN || url.origin
  if (origin !== allowed) throw createError({ statusCode: 403, statusMessage: 'Cross-site request refused' })
})

// Whether this server can serve: the database answers. It says nothing else about the installation, and needs no session, so
// a container runtime or a proxy can ask it.
export default defineEventHandler((event) => {
  try {
    useStore().adminExists()
    setHeader(event, 'cache-control', 'no-store')
    return { ok: true }
  } catch {
    throw createError({ statusCode: 503, statusMessage: 'The database does not answer.' })
  }
})

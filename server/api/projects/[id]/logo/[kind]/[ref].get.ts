// One logo file or concept as an image. The file was checked before it was stored; it is still served as an image that
// can run nothing: a policy that allows no script and no resource, and no sniffing.
export default defineEventHandler((event) => {
  const user = requireUser(event)
  const { project } = loadProject(event, user)
  const kind = getRouterParam(event, 'kind')
  const ref = getRouterParam(event, 'ref')!.replace(/\.svg$/, '')
  if (kind !== 'logo' && kind !== 'logo-concept') throw createError({ statusCode: 404, statusMessage: 'Not found' })
  const file = useStore().getFile(project.id, kind, ref)
  if (!file) throw createError({ statusCode: 404, statusMessage: 'Not found' })
  setHeader(event, 'content-type', 'image/svg+xml; charset=utf-8')
  setHeader(event, 'content-security-policy', `default-src 'none'; style-src 'unsafe-inline'; sandbox`)
  setHeader(event, 'x-content-type-options', 'nosniff')
  setHeader(event, 'cache-control', 'no-store')
  if (getQuery(event).download) setHeader(event, 'content-disposition', `attachment; filename="${file.name}"`)
  return file.data
})

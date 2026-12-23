// One kept icon or one drawn concept as an image, served so that it can run nothing (see the logo route).
export default defineEventHandler((event) => {
  const user = requireUser(event)
  const { project } = loadProject(event, user)
  const kind = getRouterParam(event, 'kind')
  const ref = getRouterParam(event, 'ref')!.replace(/\.svg$/, '')
  if (kind !== 'icon' && kind !== 'icon-concept') throw createError({ statusCode: 404, statusMessage: 'Not found' })
  const file = useStore().getFile(project.id, kind, ref)
  if (!file) throw createError({ statusCode: 404, statusMessage: 'Not found' })
  setHeader(event, 'content-type', 'image/svg+xml; charset=utf-8')
  setHeader(event, 'content-security-policy', `default-src 'none'; style-src 'unsafe-inline'; sandbox`)
  setHeader(event, 'x-content-type-options', 'nosniff')
  setHeader(event, 'cache-control', 'no-store')
  // `currentColor` in an image is black; the page shows the icons on a light ground.
  return file.data
})

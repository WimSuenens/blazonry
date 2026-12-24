import { facts } from '../../../../../interview/brand'
import { brandOf } from '../../../../../interview/session'
import { storedFont } from '../../../../../presentation/project-fonts'

// The font of one role, for the brand sheet in the app. The same rule as for the files: only an open font, and only with
// its licence text.
export default defineEventHandler((event) => {
  const { project } = loadProject(event, requireUser(event))
  const role = getRouterParam(event, 'role')!
  const { doc } = brandOf({ store: useStore(), projectId: project.id, projectName: project.name })
  const font = storedFont(useStore(), project.id, role)
  if (!font?.licenceText || facts(doc).fonts.find(f => f.role === role)?.licence !== 'open') throw createError({ statusCode: 404, statusMessage: 'Not found' })
  setHeader(event, 'content-type', 'font/woff2')
  setHeader(event, 'cache-control', 'no-store')
  return font.woff2
})

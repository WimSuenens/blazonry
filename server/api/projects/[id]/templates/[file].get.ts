import { brandOf } from '../../../../interview/session'
import { builtTemplates, officeMime } from '../../../../presentation/project-templates'
import { fontsOf } from '../../../../presentation/project-fonts'
import { primaryLogo } from '../../../../presentation/project-logo'

// One built template (`<type>-v<version>[-draft].html`, or its Word or PowerPoint file) or the record `templates.md`, made from the book as it is now.
export default defineEventHandler((event) => {
  const user = requireUser(event)
  const { project } = loadProject(event, user)
  const name = getRouterParam(event, 'file')!
  const store = useStore()
  const { doc } = brandOf({ store, projectId: project.id, projectName: project.name })
  const built = builtTemplates(store, project.id, doc, fontsOf(store, project.id, doc).css, primaryLogo(store, project.id))
  const file = built.files.find(f => f.name === name)
  if (!file) throw createError({ statusCode: 404, statusMessage: 'That template is not chosen, or the brand has a new version. Open the templates page.' })
  const html = name.endsWith('.html')
  const office = officeMime(name)
  setHeader(event, 'content-type', office ?? (html ? 'text/html; charset=utf-8' : 'text/markdown; charset=utf-8'))
  setHeader(event, 'content-security-policy', `default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'`)
  setHeader(event, 'x-content-type-options', 'nosniff')
  setHeader(event, 'cache-control', 'no-store')
  if (office || getQuery(event).download) setHeader(event, 'content-disposition', `attachment; filename="${name}"`)
  return file.data
})

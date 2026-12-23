import { renderPresentation } from '../../../presentation/render'
import { brandOf } from '../../../interview/session'
import { fontsOf } from '../../../presentation/project-fonts'
import { iconAssets } from '../../../presentation/project-icons'
import { ownAssets } from '../../../presentation/project-own-icons'
import { primaryLogo } from '../../../presentation/project-logo'

// The presentation of the brand book as one file. Whoever may read the project may read it. The page runs the plugin's
// feedback layer, so it gets a content security policy that lets it run its own inline code and nothing else.
export default defineEventHandler((event) => {
  const user = requireUser(event)
  const { project } = loadProject(event, user)
  const store = useStore()
  const { doc } = brandOf({ store, projectId: project.id, projectName: project.name })
  setHeader(event, 'content-type', 'text/html; charset=utf-8')
  setHeader(event, 'content-security-policy', `default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'`)
  setHeader(event, 'x-content-type-options', 'nosniff')
  setHeader(event, 'cache-control', 'no-store')
  if (getQuery(event).download) setHeader(event, 'content-disposition', 'attachment; filename="presentation.html"')
  return renderPresentation(doc, fontsOf(store, project.id, doc), { logo: primaryLogo(store, project.id), icons: iconAssets(store, project.id, doc), own: ownAssets(store, project.id, doc) })
})

import { brandOf } from '../../../interview/session'
import { NotApproved, renderGuide } from '../../../presentation/guide'
import { fontsOf } from '../../../presentation/project-fonts'
import { iconAssets } from '../../../presentation/project-icons'
import { ownAssets } from '../../../presentation/project-own-icons'
import { builtTemplates } from '../../../presentation/project-templates'
import { primaryLogo } from '../../../presentation/project-logo'

// The style guide, only from an approved brand book. A draft book gets a 409 that names the decisions still in draft.
export default defineEventHandler((event) => {
  const user = requireUser(event)
  const { project } = loadProject(event, user)
  const store = useStore()
  const { doc } = brandOf({ store, projectId: project.id, projectName: project.name })
  let html: string
  try {
    const fonts = fontsOf(store, project.id, doc)
    html = renderGuide(doc, fonts, { logo: primaryLogo(store, project.id), icons: iconAssets(store, project.id, doc), own: ownAssets(store, project.id, doc), templates: builtTemplates(store, project.id, doc, fonts.css, primaryLogo(store, project.id)).links })
  } catch (error) {
    if (error instanceof NotApproved) throw createError({ statusCode: 409, statusMessage: error.message, data: { drafts: error.drafts } })
    throw error
  }
  setHeader(event, 'content-type', 'text/html; charset=utf-8')
  setHeader(event, 'content-security-policy', `default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'`)
  setHeader(event, 'x-content-type-options', 'nosniff')
  setHeader(event, 'cache-control', 'no-store')
  if (getQuery(event).download) setHeader(event, 'content-disposition', 'attachment; filename="style-guide.html"')
  return html
})

import { brandOf } from '../../../../interview/session'
import { fontsZip, installableFonts } from '../../../../presentation/install-fonts'
import { slug } from '../../../../presentation/project-fonts'

// The fonts to install for the Office templates, with their licences and a short explanation.
export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  limit(event, 'install-fonts', 30)
  const { project } = loadProject(event, user)
  const store = useStore()
  const { doc } = brandOf({ store, projectId: project.id, projectName: project.name })
  setHeader(event, 'content-type', 'application/zip')
  setHeader(event, 'content-disposition', `attachment; filename="fonts-${slug(project.name)}.zip"`)
  setHeader(event, 'cache-control', 'no-store')
  return fontsZip(await installableFonts(store, project.id, doc))
})

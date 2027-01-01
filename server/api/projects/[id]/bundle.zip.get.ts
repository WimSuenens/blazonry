import { brandOf } from '../../../interview/session'
import { installableFonts } from '../../../presentation/install-fonts'
import { choicesOf } from '../../../presentation/project-templates'
import { CATALOGUE } from '../../../templates/layouts'
import { bundle } from '../../../presentation/bundle'

// The folder branding/ as one zip. Whoever may read the project may download it.
export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  const { project } = loadProject(event, user)
  const store = useStore()
  const { doc } = brandOf({ store, projectId: project.id, projectName: project.name })
  const { file, name } = bundle(store, project.id, doc, choicesOf(store, project.id).some(c => CATALOGUE[c.type].office) ? await installableFonts(store, project.id, doc) : undefined)
  setHeader(event, 'content-type', 'application/zip')
  setHeader(event, 'content-disposition', `attachment; filename="${name}"`)
  setHeader(event, 'cache-control', 'no-store')
  return file
})

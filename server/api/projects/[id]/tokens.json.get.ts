import { brandOf } from '../../../interview/session'
import { tokensJson } from '../../../presentation/tokens'

export default defineEventHandler((event) => {
  const user = requireUser(event)
  const { project } = loadProject(event, user)
  const { doc } = brandOf({ store: useStore(), projectId: project.id, projectName: project.name })
  setHeader(event, 'content-type', 'application/json; charset=utf-8')
  setHeader(event, 'content-disposition', 'attachment; filename="brand.tokens.json"')
  return tokensJson(doc)
})

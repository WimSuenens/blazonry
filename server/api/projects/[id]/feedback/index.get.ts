import { readFeedback } from '../../../../presentation/feedback'
import { brandOf } from '../../../../interview/session'

// What readers said, against the brand book as it is now. Only the owner sees it: it carries the readers' names.
export default defineEventHandler((event) => {
  const user = requireUser(event, 'owner')
  const { project, access } = loadProject(event, user)
  if (access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner reads feedback.' })
  const store = useStore()
  const { doc } = brandOf({ store, projectId: project.id, projectName: project.name })
  return readFeedback(doc, store.listFeedbackFiles(project.id))
})

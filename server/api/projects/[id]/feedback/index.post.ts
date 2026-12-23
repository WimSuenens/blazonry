import { z } from 'zod'
import { parseFeedbackFile } from '../../../../presentation/feedback'
import { brandOf } from '../../../../interview/session'
import { facts } from '../../../../interview/brand'

const MAX_FILES = 100

// The owner brings back a feedback file a reader downloaded from the presentation. It is read, never run: only its
// text is stored, and the page shows it as text.
export default defineEventHandler(async (event) => {
  const user = requireUser(event, 'owner')
  const { project, access } = loadProject(event, user)
  if (access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner adds feedback.' })
  const { text } = await parseBody(event, z.object({ text: z.string().min(2).max(300_000) }))
  const store = useStore()
  const { doc } = brandOf({ store, projectId: project.id, projectName: project.name })
  const parsed = parseFeedbackFile(text, facts(doc).name)
  if (!parsed.ok) throw createError({ statusCode: 422, statusMessage: `That file was not added: ${parsed.reason}.` })
  if (store.listFeedbackFiles(project.id).length >= MAX_FILES) throw createError({ statusCode: 409, statusMessage: `A project holds at most ${MAX_FILES} feedback files. Remove one first.` })
  const id = store.addFeedbackFile(project.id, parsed.name || 'Reader', text)
  return { id, name: parsed.name }
})

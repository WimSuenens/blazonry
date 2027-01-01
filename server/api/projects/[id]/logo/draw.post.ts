import { brandOf } from '../../../../interview/session'
import { briefOf, drawConcepts } from '../../../../drawing/logo'
import { drawerFor } from '../../../../utils/drawer'

// The model draws three logo concepts from the brand book: what it holds about the company, the palette and the heading
// font. What fails the checks is dropped and said; the rest is kept until the owner chooses. Drawing again replaces them.
export default defineEventHandler(async (event) => {
  const user = requireUser(event, 'owner')
  limit(event, 'logo-draw', 6, 60_000)
  const { project, access } = loadProject(event, user)
  if (access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner draws logo concepts.' })
  const store = useStore()
  const { doc } = brandOf({ store, projectId: project.id, projectName: project.name })
  const brief = briefOf(doc, store.listDecisionNeeds(project.id).filter(s => s.need === 'logo.sign').map(s => s.decision))
  if (!brief.name || brief.palette.length < 2) throw createError({ statusCode: 422, statusMessage: 'Draw a logo after the interview has set the name and the colours.' })
  const model = await modelForRun(user.id)
  let drawn
  try {
    drawn = await drawConcepts(brief, drawerFor(model))
  } catch {
    throw createError({ statusCode: 502, statusMessage: 'The model did not answer. Try again in a minute.' })
  }
  store.transaction(() => {
    for (const old of store.listFiles(project.id, 'logo-concept')) store.deleteFile(project.id, 'logo-concept', old.ref)
    for (const c of drawn.concepts) store.putFile(project.id, 'logo-concept', c.id, { name: `logo-concept-${c.id}.svg`, meta: { idea: c.idea, direction: c.direction }, data: Buffer.from(c.svg, 'utf8') })
  })
  return { concepts: drawn.concepts.map(c => ({ id: c.id, direction: c.direction, idea: c.idea })), failed: drawn.failed }
})

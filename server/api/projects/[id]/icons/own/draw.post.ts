import { z } from 'zod'
import { decisionsOf } from '../../../../../interview/brand'
import { brandOf } from '../../../../../interview/session'
import { briefOf } from '../../../../../drawing/logo'
import { MAX_CONCEPTS, MIN_CONCEPTS, conceptsOf, drawIcons } from '../../../../../drawing/icons'
import { ownRules } from '../../../../../presentation/project-own-icons'
import { drawerFor } from '../../../../../utils/drawer'

// The model draws the owner's concepts in three style directions, on the grid and stroke the book decided. What fails the
// checks is dropped and said; the rest is kept until the owner chooses. Drawing again replaces what was not kept.
export default defineEventHandler(async (event) => {
  const user = requireUser(event, 'owner')
  limit(event, 'icons-draw', 6, 60_000)
  const { project, access } = loadProject(event, user)
  if (access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner draws icons.' })
  const { concepts: raw } = await parseBody(event, z.object({ concepts: z.array(z.string().max(60)).max(40) }))
  const concepts = conceptsOf(raw)
  if (concepts.length < MIN_CONCEPTS || concepts.length > MAX_CONCEPTS) throw createError({ statusCode: 422, statusMessage: `Name ${MIN_CONCEPTS} to ${MAX_CONCEPTS} concepts, one idea each.` })
  const store = useStore()
  const { doc } = brandOf({ store, projectId: project.id, projectName: project.name })
  const found = ownRules(doc)
  if (!found) throw createError({ statusCode: 422, statusMessage: 'The grid and the stroke are decisions of the brand book. Choose a library set first, or name the stroke in the Imagery decisions.' })
  const brief = briefOf(doc)
  if (!brief.name || brief.palette.length < 2) throw createError({ statusCode: 422, statusMessage: 'Draw icons after the interview has set the name and the colours.' })
  const imagery = decisionsOf(doc).filter(d => d.section === 'Imagery').map(d => d.text)
  const model = await modelForRun(user.id)
  let drawn
  try {
    drawn = await drawIcons(brief, concepts, found.rules, imagery, drawerFor(model))
  } catch {
    throw createError({ statusCode: 502, statusMessage: 'The model did not answer. Try again in a minute.' })
  }
  store.transaction(() => {
    for (const old of store.listFiles(project.id, 'icon-concept')) store.deleteFile(project.id, 'icon-concept', old.ref)
    for (const icon of drawn.icons.filter(i => !i.problems.length)) store.putFile(project.id, 'icon-concept', `${icon.direction}.${icon.name}`, { name: `${icon.name}.svg`, meta: { direction: icon.direction }, data: Buffer.from(icon.svg, 'utf8') })
    store.putFile(project.id, 'icon-brief', 'brief', { name: 'brief.json', data: Buffer.from(JSON.stringify({ concepts, ideas: drawn.ideas, placeholder: drawn.placeholder }), 'utf8') })
  })
  return { failed: drawn.icons.filter(i => i.problems.length).map(i => ({ direction: i.direction, name: i.name, problems: i.problems })), placeholder: drawn.placeholder }
})

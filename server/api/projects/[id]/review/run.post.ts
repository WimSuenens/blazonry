import { z } from 'zod'
import { brandOf } from '../../../../interview/session'
import { MAX_PIECE, reviewPiece } from '../../../../review/review'
import { saveReview } from '../../../../presentation/project-reviews'
import { reviewerFor } from '../../../../utils/reviewer'

// The owner has a piece (text, or an HTML, SVG or CSS file read in the browser) reviewed against the brand book. What a
// script can measure is measured; the rest is read by the model when there is one. The piece is data and never run: it is
// checked as text and stored only as the report that quotes it.
export default defineEventHandler(async (event) => {
  const user = requireUser(event, 'owner')
  limit(event, 'review', 8, 60_000)
  const { project, access } = loadProject(event, user)
  if (access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner has a piece reviewed.' })
  const body = await parseBody(event, z.object({
    title: z.string().trim().max(80).default(''),
    kind: z.enum(['text', 'html', 'svg', 'css']),
    name: z.string().trim().max(120).default(''),
    text: z.string().max(MAX_PIECE),
    asLogo: z.boolean().default(false)
  }))
  if (!body.text.trim()) throw createError({ statusCode: 422, statusMessage: 'Add the text or the file to review.' })
  const store = useStore()
  const { doc } = brandOf({ store, projectId: project.id, projectName: project.name })
  if (!doc.sections.some(s => s.lines.some(l => 'd' in l))) throw createError({ statusCode: 422, statusMessage: 'The brand book holds no decisions yet. Review a piece after the interview.' })
  const model = await modelForRun(user.id)
  const name = body.name || (body.kind === 'text' ? 'pasted text' : `${body.kind} file`)
  const report = await reviewPiece(doc, { kind: body.kind, name, text: body.text, asLogo: body.asLogo }, reviewerFor(model), { title: body.title || name, date: new Date().toISOString().slice(0, 10) })
  const saved = saveReview(store, project.id, report)
  return { ref: saved.ref, report }
})

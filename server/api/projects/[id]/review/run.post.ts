import { z } from 'zod'
import { PageError } from '../../../../context/fetch-page'
import { brandOf } from '../../../../interview/session'
import { MAX_PIECE, reviewPiece } from '../../../../review/review'
import type { Piece } from '../../../../review/review'
import { readWebPage } from '../../../../review/web-page'
import { saveReview } from '../../../../presentation/project-reviews'
import { reviewerFor } from '../../../../utils/reviewer'

const title = z.string().trim().max(80).default('')
const input = z.union([
  z.object({ kind: z.literal('page'), title, address: z.string().trim().min(1).max(2000) }),
  z.object({
    title,
    kind: z.enum(['text', 'html', 'svg', 'css']),
    name: z.string().trim().max(120).default(''),
    text: z.string().max(MAX_PIECE),
    asLogo: z.boolean().default(false)
  })
])

// The owner has a piece (text, an HTML, SVG or CSS file read in the browser, or a web page by its address) reviewed against
// the brand book. What a script can measure is measured; the rest is read by the model when there is one. The piece is data
// and never run: it is checked as text and stored only as the report that quotes it.
export default defineEventHandler(async (event) => {
  const user = requireUser(event, 'owner')
  const { project, access } = loadProject(event, user)
  if (access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner has a piece reviewed.' })
  const body = await parseBody(event, input)
  if (body.kind !== 'page' && !body.text.trim()) throw createError({ statusCode: 422, statusMessage: 'Add the text or the file to review.' })
  limit(event, 'review', 8, 60_000)
  const store = useStore()
  const { doc } = brandOf({ store, projectId: project.id, projectName: project.name })
  if (!doc.sections.some(s => s.lines.some(l => 'd' in l))) throw createError({ statusCode: 422, statusMessage: 'The brand book holds no decisions yet. Review a piece after the interview.' })
  const piece = body.kind === 'page' ? await pageAt(body.address) : { kind: body.kind, name: body.name || (body.kind === 'text' ? 'pasted text' : `${body.kind} file`), text: body.text, asLogo: body.asLogo }
  const model = await modelForRun(user.id)
  const report = await reviewPiece(doc, piece, reviewerFor(model), { title: body.title || piece.page?.title.slice(0, 80) || piece.name.replace(/^https?:\/\//, '').slice(0, 80), date: new Date().toISOString().slice(0, 10) })
  const saved = saveReview(store, project.id, report)
  return { ref: saved.ref, report }
})

async function pageAt(address: string): Promise<Piece> {
  try {
    // An address typed without https:// is a web address all the same.
    const page = await readWebPage(/^[a-z][a-z\d+.-]*:/i.test(address) && !/^[^/]+:\d+(\/|$)/.test(address) ? address : `https://${address}`)
    return { kind: 'page', name: page.address, text: page.lines.join('\n'), page }
  } catch (error) {
    if (error instanceof PageError) throw createError({ statusCode: 422, statusMessage: error.message })
    throw error
  }
}

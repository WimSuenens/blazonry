import { facts, setList } from '../../../../../interview/brand'
import { brandOf, editBook } from '../../../../../interview/session'
import { MAX_FONT_BYTES, prepareFont } from '../../../../../presentation/fonts'
import { slug } from '../../../../../presentation/project-fonts'

// The owner adds the file of one font of the book. Only an open font takes a file. What it is comes from its first bytes,
// not from its name; it is wrapped to woff2 once, here, and the book names it under assets/fonts/.
export default defineEventHandler(async (event) => {
  const user = requireUser(event, 'owner')
  const ctx = interviewContext(event, user)
  const { access } = loadProject(event, user)
  if (access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner adds files.' })
  const role = getRouterParam(event, 'role')!
  const font = facts(brandOf(ctx).doc).fonts.find(f => f.role === role)
  if (!font) throw createError({ statusCode: 404, statusMessage: `The brand book has no font with the role "${role}".` })
  if (font.licence !== 'open') throw createError({ statusCode: 422, statusMessage: 'Only a font with an open licence takes a file. A licensed font is never copied into a file.' })
  const part = (await readMultipartFormData(event))?.find(p => p.name === 'file')
  if (!part?.data.length) throw createError({ statusCode: 400, statusMessage: 'Choose a font file.' })
  if (part.data.length > MAX_FONT_BYTES) throw createError({ statusCode: 413, statusMessage: `A font file is at most ${MAX_FONT_BYTES / 1_000_000} MB. Use a subset of the font.` })
  let prepared
  try {
    prepared = prepareFont(Buffer.from(part.data))
  } catch (error) {
    throw createError({ statusCode: 422, statusMessage: (error as Error).message })
  }
  const path = `assets/fonts/${slug(font.family)}.${prepared.type}`
  const store = ctx.store
  store.transaction(() => {
    store.putFile(ctx.projectId, 'font', role, { name: path.split('/').pop()!, meta: { type: prepared.type }, data: part.data })
    store.putFile(ctx.projectId, 'font-woff2', role, { name: 'font.woff2', meta: { weight: prepared.weight }, data: prepared.woff2 })
    editBook(ctx, (doc) => {
      setList(doc, 'fonts', facts(doc).fonts.map(f => ({ role: f.role, family: f.family, licence: f.licence, file: f.role === role ? path : f.file, fallback: f.fallback })))
    })
  })
  return { ok: true, file: path }
})

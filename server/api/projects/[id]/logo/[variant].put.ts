import { facts } from '../../../../interview/brand'
import { brandOf, editBook } from '../../../../interview/session'
import { VARIANTS, cleanLogo, logoProblems } from '../../../../drawing/logo'
import type { Variant } from '../../../../drawing/logo'
import { logoFiles, syncLogo } from '../../../../presentation/project-logo'

// The owner adds a logo file of their own: primary, one-colour or icon. It is checked against the palette of the book and
// stored cleaned; a file that fails is refused with every reason.
export default defineEventHandler(async (event) => {
  const user = requireUser(event, 'owner')
  const ctx = interviewContext(event, user)
  const { access } = loadProject(event, user)
  if (access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner adds files.' })
  const variant = getRouterParam(event, 'variant') as Variant
  if (!VARIANTS.includes(variant)) throw createError({ statusCode: 404, statusMessage: 'The variants are primary, mono and icon.' })
  const part = (await readMultipartFormData(event))?.find(p => p.name === 'file')
  if (!part?.data.length) throw createError({ statusCode: 400, statusMessage: 'Choose an SVG file.' })
  if (part.data.length > 400_000) throw createError({ statusCode: 413, statusMessage: 'A logo file is at most 100 KB.' })
  const svg = cleanLogo(Buffer.from(part.data).toString('utf8'))
  const palette = facts(brandOf(ctx).doc).colours.map(c => c.hex)
  if (palette.length < 2) throw createError({ statusCode: 422, statusMessage: 'Set the colours in the interview first: a logo is checked against the palette.' })
  const problems = logoProblems(svg, palette, { mono: variant === 'mono' })
  if (problems.length) throw createError({ statusCode: 422, statusMessage: `This logo does not pass: ${problems.join('; ')}.`, data: { problems } })
  ctx.store.transaction(() => {
    ctx.store.putFile(ctx.projectId, 'logo', variant, { name: `logo-${variant}.svg`, meta: { origin: 'uploaded' }, data: Buffer.from(svg, 'utf8') })
    editBook(ctx, doc => syncLogo(doc, logoFiles(ctx.store, ctx.projectId)))
  })
  return { ok: true }
})

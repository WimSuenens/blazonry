import { z } from 'zod'
import { facts } from '../../../../../interview/brand'
import { brandOf } from '../../../../../interview/session'
import { slug } from '../../../../../presentation/project-fonts'

// The licence text that travels with a font file. Blazonry does not write it: the owner gives the text the font came with.
export default defineEventHandler(async (event) => {
  const user = requireUser(event, 'owner')
  const ctx = interviewContext(event, user)
  const { access } = loadProject(event, user)
  if (access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner adds files.' })
  const role = getRouterParam(event, 'role')!
  const font = facts(brandOf(ctx).doc).fonts.find(f => f.role === role)
  if (!font) throw createError({ statusCode: 404, statusMessage: `The brand book has no font with the role "${role}".` })
  const { text } = await parseBody(event, z.object({ text: z.string().trim().min(20).max(30_000) }))
  ctx.store.putFile(ctx.projectId, 'font-licence', role, { name: `LICENSE-${slug(font.family)}.txt`, data: Buffer.from(`${text}\n`, 'utf8') })
  return { ok: true }
})

import { z } from 'zod'
import { DIRECTIONS } from '../../../../drawing/logo'
import { editBook } from '../../../../interview/session'
import { logoFiles, syncLogo } from '../../../../presentation/project-logo'

// The owner keeps one concept as the primary logo. It stays a concept until a designer has finished it.
export default defineEventHandler(async (event) => {
  const user = requireUser(event, 'owner')
  const ctx = interviewContext(event, user)
  const { access } = loadProject(event, user)
  if (access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner chooses the logo.' })
  const { concept } = await parseBody(event, z.object({ concept: z.enum(DIRECTIONS) }))
  const chosen = ctx.store.getFile(ctx.projectId, 'logo-concept', concept)
  if (!chosen) throw createError({ statusCode: 404, statusMessage: 'That concept is not there any more. Draw again.' })
  ctx.store.transaction(() => {
    ctx.store.putFile(ctx.projectId, 'logo', 'primary', { name: 'logo-primary.svg', meta: { origin: 'drawn', direction: concept }, data: chosen.data })
    editBook(ctx, doc => syncLogo(doc, logoFiles(ctx.store, ctx.projectId)))
  })
  return { ok: true }
})

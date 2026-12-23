import { VARIANTS } from '../../../../drawing/logo'
import { editBook } from '../../../../interview/session'
import { logoFiles, syncLogo } from '../../../../presentation/project-logo'

export default defineEventHandler((event) => {
  const user = requireUser(event, 'owner')
  const ctx = interviewContext(event, user)
  const { access } = loadProject(event, user)
  if (access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner removes files.' })
  const variant = getRouterParam(event, 'variant')!
  if (!(VARIANTS as readonly string[]).includes(variant)) throw createError({ statusCode: 404, statusMessage: 'The variants are primary, mono and icon.' })
  ctx.store.transaction(() => {
    ctx.store.deleteFile(ctx.projectId, 'logo', variant)
    editBook(ctx, doc => syncLogo(doc, logoFiles(ctx.store, ctx.projectId)))
  })
  return { ok: true }
})

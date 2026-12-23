import { facts, setList } from '../../../../../interview/brand'
import { editBook } from '../../../../../interview/session'

export default defineEventHandler((event) => {
  const user = requireUser(event, 'owner')
  const ctx = interviewContext(event, user)
  const { access } = loadProject(event, user)
  if (access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner removes files.' })
  const role = getRouterParam(event, 'role')!
  ctx.store.transaction(() => {
    for (const kind of ['font', 'font-woff2', 'font-licence']) ctx.store.deleteFile(ctx.projectId, kind, role)
    editBook(ctx, (doc) => {
      setList(doc, 'fonts', facts(doc).fonts.map(f => ({ role: f.role, family: f.family, licence: f.licence, file: f.role === role ? undefined : f.file, fallback: f.fallback })))
    })
  })
  return { ok: true }
})

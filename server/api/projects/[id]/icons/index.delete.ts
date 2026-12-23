import { editBook } from '../../../../interview/session'
import { SETS } from '../../../../icons/library'
import { setLibraryItem } from '../../../../presentation/project-icons'

export default defineEventHandler((event) => {
  const user = requireUser(event, 'owner')
  const ctx = interviewContext(event, user)
  const { access } = loadProject(event, user)
  if (access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner removes the set.' })
  ctx.store.transaction(() => {
    for (const s of SETS) ctx.store.deleteFile(ctx.projectId, 'icon-set', s.prefix)
    editBook(ctx, doc => setLibraryItem(doc, null))
  })
  return { ok: true }
})

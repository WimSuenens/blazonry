import { editBook } from '../../../../../interview/session'
import { ownFiles, ownRules, syncOwn } from '../../../../../presentation/project-own-icons'

// Takes the kept set out of the book and the files. The concepts that were drawn stay, so the owner can keep others.
export default defineEventHandler((event) => {
  const user = requireUser(event, 'owner')
  const ctx = interviewContext(event, user)
  const { access } = loadProject(event, user)
  if (access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner removes icons.' })
  ctx.store.transaction(() => {
    for (const old of ctx.store.listFiles(ctx.projectId, 'icon')) ctx.store.deleteFile(ctx.projectId, 'icon', old.ref)
    editBook(ctx, doc => syncOwn(doc, ownFiles(ctx.store, ctx.projectId), ownRules(doc)?.rules ?? { stroke: 1.5, size: 24 }))
  })
  return { ok: true }
})

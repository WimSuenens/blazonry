import { z } from 'zod'
import { facts } from '../../../../../interview/brand'
import { brandOf, editBook } from '../../../../../interview/session'
import { checkSet, rulesFor } from '../../../../../drawing/check-icons'
import { DIRECTIONS } from '../../../../../drawing/icons'
import { ownFiles, ownRules, syncOwn } from '../../../../../presentation/project-own-icons'

// The owner keeps one drawing for every concept, from any direction (so two directions can be merged). The kept set is
// checked as a set: one line cap and join through it. It is a concept until a designer has finished it.
export default defineEventHandler(async (event) => {
  const user = requireUser(event, 'owner')
  const ctx = interviewContext(event, user)
  const { access } = loadProject(event, user)
  if (access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner keeps icons.' })
  const { picks } = await parseBody(event, z.object({ picks: z.record(z.string().max(40), z.enum(DIRECTIONS)) }))
  const store = ctx.store
  const brief = store.getFile(ctx.projectId, 'icon-brief', 'brief')
  if (!brief) throw createError({ statusCode: 409, statusMessage: 'Draw the concepts first.' })
  const { concepts } = JSON.parse(brief.data.toString('utf8')) as { concepts: string[] }
  const missing = concepts.filter(name => !picks[name])
  if (missing.length) throw createError({ statusCode: 422, statusMessage: `Choose a direction for every concept: ${missing.join(', ')} has none.` })
  const { doc } = brandOf(ctx)
  const found = ownRules(doc)
  if (!found) throw createError({ statusCode: 422, statusMessage: 'The grid and the stroke are decisions of the brand book.' })
  const chosen = concepts.map((name) => {
    const file = store.getFile(ctx.projectId, 'icon-concept', `${picks[name]}.${name}`)
    if (!file) throw createError({ statusCode: 422, statusMessage: `${name} was not drawn in direction ${picks[name]} (it did not pass the checks). Choose another direction.` })
    return { name, direction: picks[name]!, text: file.data.toString('utf8') }
  })
  const problems = checkSet(chosen.map(c => ({ file: `${c.name}.svg`, text: c.text })), rulesFor(found.rules.stroke, facts(doc).colours.map(c => c.hex)))
  if (problems.length) throw createError({ statusCode: 422, statusMessage: `This set does not pass: ${problems.map(p => `${p.file}: ${p.problem}`).join('; ')}.`, data: { problems } })
  store.transaction(() => {
    for (const old of store.listFiles(ctx.projectId, 'icon')) store.deleteFile(ctx.projectId, 'icon', old.ref)
    for (const c of chosen) store.putFile(ctx.projectId, 'icon', c.name, { name: `${c.name}.svg`, meta: { direction: c.direction }, data: Buffer.from(c.text, 'utf8') })
    editBook(ctx, d => syncOwn(d, ownFiles(store, ctx.projectId), found.rules))
  })
  return { ok: true }
})

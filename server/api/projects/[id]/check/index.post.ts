import { facts } from '../../../../interview/brand'
import { atMost, heldBy, itemsOf } from '../../../../interview/check-book'
import { checkWholeBook } from '../../../../interview/contradict'
import { brandOf } from '../../../../interview/session'
import { checkerFor } from '../../../../utils/checker'

// Every decision of the book compared with every other. It writes nothing.
export default defineEventHandler(async (event) => {
  const user = requireUser(event, 'owner')
  limit(event, 'check-book', 6, 60_000)
  const ctx = interviewContext(event, user)
  if (ctx.access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner checks the brand book.' })
  const { doc } = brandOf(ctx)
  const items = itemsOf(ctx, doc)
  const f = facts(doc)
  const ask = atMost(6, checkerFor(await modelForRun(user.id)))
  let answers = 0
  const { conflicts, complete, more } = await checkWholeBook({ items, palette: f.colours.map(c => c.hex), language: f.language || 'en', held: heldBy(ctx) }, async (input) => {
    const said = await ask(input)
    answers++
    return said
  })
  if (!answers && !conflicts.length && items.length) throw createError({ statusCode: 502, statusMessage: 'The model did not answer. Try again in a minute.' })
  const byId = new Map(items.map(i => [i.id, i]))
  return {
    complete, more, decisions: items.length,
    conflicts: conflicts.map(c => ({ why: c.why, options: c.options, parties: c.ids.map((id) => {
      const { section, text, locked } = byId.get(id)!
      return { id, section, text, locked: !!locked }
    }) }))
  }
})

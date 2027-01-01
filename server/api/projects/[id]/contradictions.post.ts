import { z } from 'zod'
import { facts } from '../../../interview/brand'
import { heldBy, itemsOf } from '../../../interview/check-book'
import { findContradictions, SAID } from '../../../interview/contradict'
import type { Item } from '../../../interview/contradict'
import { brandOf } from '../../../interview/session'
import { needById } from '../../../interview/topics'
import { checkerFor } from '../../../utils/checker'

const input = z.object({
  lines: z.array(z.object({ text: z.string().trim().min(1).max(2000), settles: z.array(z.string()).min(1) })).min(1).max(12),
  colours: z.array(z.object({ hex: z.string().regex(/^#[0-9A-Fa-f]{6}$/) })).max(8).default([])
})

// The lines the owner is about to approve, compared with each other and with the book. It writes nothing.
export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  const ctx = interviewContext(event, user)
  const { lines, colours } = await parseBody(event, input)
  const { doc } = brandOf(ctx)
  const f = facts(doc)
  const book = itemsOf(ctx, doc)
  const items: Item[] = lines.map((l, i) => ({ id: `L${i + 1}`, section: needById(l.settles[0]!)?.section ?? '', text: l.text, said: l.settles.some(id => SAID.includes(id)), locked: l.settles.some(id => needById(id)?.writes) }))
  const judge = checkerFor(await modelForRun(user.id))
  const { conflicts, complete } = await findContradictions({ lines: items, book, palette: (colours.length ? colours : f.colours).map(c => c.hex), language: f.language || 'en', held: heldBy(ctx) }, judge)
  const byId = new Map([...book, ...items].map(i => [i.id, i]))
  return { complete, conflicts: conflicts.map(c => ({ why: c.why, options: c.options, parties: c.ids.map((id) => {
    const { section, text, locked } = byId.get(id)!
    return { id, section, text, locked: !!locked }
  }) })) }
})

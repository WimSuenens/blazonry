import { z } from 'zod'
import { decisionsOf, facts } from '../../../interview/brand'
import { findContradictions, SAID } from '../../../interview/contradict'
import type { Item } from '../../../interview/contradict'
import { mineSections } from '../../../interview/plan'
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
  const mine = mineSections({ userId: user.id, kind: ctx.kind }, ctx.store.listAssignments(ctx.projectId))
  // The name, the palette and the families also stand in fields of the book: rewording the line would leave those behind.
  const fields: Record<string, string[]> = { Naming: [f.name], Colour: f.colours.map(c => c.hex), Type: f.fonts.map(x => x.family) }
  const said = new Set(ctx.store.listDecisionNeeds(ctx.projectId).filter(s => SAID.includes(s.need)).map(s => s.decision))
  const book: Item[] = decisionsOf(doc).filter(d => d.section !== 'Changes').map(d => ({
    id: `D${d.n}`, section: d.section, text: d.text, said: said.has(d.n),
    locked: (ctx.kind !== 'owner' && !mine.has(d.section)) || (fields[d.section] ?? []).some(v => v && d.text.toLowerCase().includes(v.toLowerCase()))
  }))
  const items: Item[] = lines.map((l, i) => ({ id: `L${i + 1}`, section: needById(l.settles[0]!)?.section ?? '', text: l.text, said: l.settles.some(id => SAID.includes(id)), locked: l.settles.some(id => needById(id)?.writes) }))
  const judge = checkerFor(await modelForRun(user.id))
  const { conflicts, complete } = await findContradictions({ lines: items, book, palette: (colours.length ? colours : f.colours).map(c => c.hex), language: f.language || 'en' }, judge)
  const byId = new Map([...book, ...items].map(i => [i.id, i]))
  return { complete, conflicts: conflicts.map(c => ({ why: c.why, options: c.options, parties: c.ids.map((id) => {
    const { section, text, locked } = byId.get(id)!
    return { id, section, text, locked: !!locked }
  }) })) }
})

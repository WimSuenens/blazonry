import { z } from 'zod'
import { decisionsOf } from './brand'
import { keepTogether } from './check-book'
import { Refused, brandOf, interviewState, changeDecision, keepAnswer, setColours, setFonts, setName, skipQuestion, writeDecision } from './session'
import type { Ctx } from './session'
import { mineSections } from './plan'
import { needById } from './topics'

export type Message = { id: string, role: string, toolCallId?: string, content?: unknown, toolCalls?: { id: string, function: { name: string, arguments: string } }[] }

const colour = z.object({ role: z.string().min(1), name: z.string().min(1), hex: z.string().regex(/^#[0-9A-Fa-f]{6}$/) })
const font = z.object({ role: z.string().min(1), family: z.string().min(1), licence: z.enum(['open', 'licensed', 'system']), file: z.string().optional(), fallback: z.enum(['serif', 'sans-serif', 'monospace', 'system-ui', 'cursive', 'fantasy']).optional() })

// A model fills in fields a topic does not ask for, with nothing in them. Nothing is the same as not given.
const given = <T extends z.ZodType>(type: T) => z.preprocess(v => (v === null || v === '' || (Array.isArray(v) && !v.length) ? undefined : v), type.optional())

// What the interviewer puts before the owner at the end of a topic. The browser draws it; nothing in it counts until
// the owner says yes.
const proposal = z.object({
  decisions: z.array(z.object({ settles: z.array(z.string()).min(1), text: z.string(), rests_on: z.array(z.number()).nullish() })).min(1).max(12),
  name: given(z.string().trim().min(1).max(100)),
  colours: given(z.array(colour).min(2).max(8)),
  fonts: given(z.array(font).min(1).max(4))
})
// What the owner sends back: the answers of a round, or a yes to the proposal with the lines as they stand on screen.
const reply = z.object({
  answers: z.array(z.object({ id: z.string(), answer: z.string().optional(), skipped: z.boolean().optional() })).max(20).optional(),
  approved: z.boolean().optional(),
  decisions: z.array(z.object({ text: z.string().max(2000), checked: z.boolean().optional() })).optional(),
  // How a contradiction was solved: earlier decisions that get another text, and lines a collaborator leaves to the owner.
  changes: z.array(z.object({ n: z.number().int(), text: z.string().max(2000), why: z.string().max(300) })).max(20).default([]),
  leave: z.array(z.object({ line: z.number().int().min(0), because: z.number().int(), why: z.string().max(300) })).max(20).default([]),
  // What the owner said can stand together, by text.
  held: z.array(z.array(z.string().max(2000)).min(1).max(3)).max(20).default([])
})

// A run starts when the browser adds the owner's word to the thread. The server acts on it before the model is asked
// anything: it keeps the answers, puts aside what was skipped, and writes the decisions the owner approved, word for
// word. So none of that depends on what a model does. The model gets the new state with it, or the reason for a no.
export function applyAnswer(messages: Message[], ctx: Ctx): Message[] {
  const last = messages.at(-1)
  if (last?.role !== 'tool' || typeof last.content !== 'string') return messages
  const call = messages.flatMap(m => m.toolCalls ?? []).find(c => c.id === last.toolCallId)
  if (!call || !['ask_round', 'propose_topic'].includes(call.function.name)) return messages
  const said = json(last.content)
  const parsed = reply.safeParse(said)
  if (!parsed.success) return messages
  const { answers, approved, decisions, changes, leave, held } = parsed.data
  let problem: string | undefined
  for (const a of answers ?? []) {
    try {
      if (a.skipped) skipQuestion(ctx, a.id)
      else if (a.answer?.trim()) keepAnswer(ctx, a.id, a.answer)
    } catch (error) {
      if (!(error instanceof Refused)) throw error
    }
  }
  if (approved && call.function.name === 'propose_topic') {
    try {
      approve(ctx, json(call.function.arguments), decisions ?? [], changes, leave, held)
    } catch (error) {
      if (!(error instanceof Refused)) throw error
      problem = `Nothing was written. ${error.message}`
    }
  }
  return [...messages.slice(0, -1), { ...last, content: JSON.stringify({ ...said as object, ...(problem ? { approved: false, problem } : {}), state: interviewState(ctx) }) }]
}

// All of it or nothing. The owner's yes approves; a collaborator's yes writes drafts, which the owner approves later.
type Reply = z.infer<typeof reply>
function approve(ctx: Ctx, args: unknown, lines: NonNullable<Reply['decisions']>, changes: Reply['changes'], leave: Reply['leave'], held: Reply['held']) {
  const parsed = proposal.safeParse(args)
  if (!parsed.success) throw new Refused(`The proposal is not complete: ${parsed.error.issues.map(i => `${i.path.join('.')} ${i.message}`).join('; ')}`)
  const p = parsed.data
  const writes = new Set(p.decisions.flatMap(d => d.settles).map(id => needById(id)?.writes))
  for (const key of ['name', 'colours', 'fonts'] as const) if (writes.has(key) && !p[key]) throw new Refused(`Give "${key}" with this proposal: the need asks for it.`)
  ctx.store.transaction(() => {
    for (const c of changes) {
      const now = decisionsOf(brandOf(ctx).doc).find(d => d.n === c.n)
      if (!now) throw new Refused(`D${c.n} does not exist.`)
      if (ctx.kind !== 'owner' && !mineSections({ userId: ctx.user.id, kind: ctx.kind }, ctx.store.listAssignments(ctx.projectId)).has(now.section)) throw new Refused(`The section "${now.section}" is not yours to change.`)
      if (now.text === c.text.replace(/\s+/g, ' ').trim()) continue
      try {
        changeDecision(ctx, c.n, c.text, c.why, ctx.kind === 'owner')
      } catch (error) {
        throw new Refused((error as Error).message)
      }
    }
    // Reworded together: none of them needs another look because of the others.
    for (const c of changes) ctx.store.clearReviews(ctx.projectId, c.n)
    if (ctx.kind === 'owner') keepTogether(ctx, held)
    if (writes.has('name')) setName(ctx, p.name!)
    if (writes.has('colours')) setColours(ctx, p.colours!)
    if (writes.has('fonts')) setFonts(ctx, p.fonts!.map(f => ({ ...f })))
    p.decisions.forEach((d, i) => {
      const text = lines[i]?.text ?? d.text
      const needs = d.settles.map(needById)
      // Trying again after a failed run sends the same yes twice.
      const section = needs[0]?.section
      const settled = new Set(ctx.store.listQuestionStates(ctx.projectId).filter(s => s.state === 'answered').map(s => s.questionId))
      if (d.settles.every(id => settled.has(id)) && decisionsOf(brandOf(ctx).doc).some(x => x.section === section && x.text === text.replace(/\s+/g, ' ').trim())) return
      const written = writeDecision(ctx, { settles: d.settles, text, restsOn: d.rests_on ?? [], approved: ctx.kind === 'owner', assumption: needs.some(n => n?.trait === 'customers') && !lines[i]?.checked })
      for (const l of leave) if (l.line === i) ctx.store.addReview(ctx.projectId, Number(written.id.slice(1)), l.because, l.why)
    })
  })
}

function json(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

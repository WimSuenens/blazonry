import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it } from 'vitest'
import type { RunAgentInput } from '@ag-ui/core'
import { QUESTIONS } from '../../server/interview/bank'
import { checkText, decisionsOf, facts, serializeDoc } from '../../server/interview/brand'
import { applySkip } from '../../server/interview/skip'
import type { Message } from '../../server/interview/skip'
import { brandOf, interviewState } from '../../server/interview/session'
import type { Ctx } from '../../server/interview/session'
import { createInterviewer } from '../../server/utils/interviewer'
import { createStore, migrate } from '../../server/utils/store'
import { streamRun } from '../../server/utils/stream-run'
import { collect } from './collect'
import type { AgUiEvent } from './collect'

const askQuestion = {
  name: 'ask_question',
  description: 'Show the owner a question card.',
  parameters: { type: 'object', properties: { id: { type: 'string' }, section: { type: 'string' }, title: { type: 'string' }, body: { type: 'string' }, recommendation: { type: 'string' }, why: { type: 'string' } }, required: ['id', 'title', 'body', 'recommendation', 'why'] }
}

let ctx: Ctx
let cas: Ctx

beforeEach(() => {
  const db = new DatabaseSync(':memory:')
  migrate(db)
  const store = createStore(db)
  const o = store.createUser({ email: 'o@example.org', name: 'Olga', role: 'owner' })
  const c = store.createUser({ email: 'c@example.org', name: 'Cas', role: 'collaborator' })
  const project = store.createProject(o.id, 'Bike shop')
  store.addMember(project.id, c.id)
  ctx = { store, projectId: project.id, projectName: 'Bike shop', user: o, kind: 'owner' }
  cas = { ...ctx, user: c, kind: 'member' }
})

const input = (messages: RunAgentInput['messages']): RunAgentInput => ({ threadId: 't1', runId: crypto.randomUUID(), messages, tools: [askQuestion], context: [], state: {}, forwardedProps: {} })
const types = (events: AgUiEvent[]) => events.map(e => e.type)
const joined = (events: AgUiEvent[], type: string, field: string) => events.filter(e => e.type === type).map(e => String(e[field])).join('')
const said = (events: AgUiEvent[]) => events.filter(e => e.type === 'TEXT_MESSAGE_CHUNK' || e.type === 'TEXT_MESSAGE_CONTENT').map(e => String(e.delta)).join('')
const card = (events: AgUiEvent[]) => {
  const start = events.findLast(e => e.type === 'TOOL_CALL_START' && e.toolCallName === 'ask_question') as { toolCallId: string } | undefined
  if (!start) return undefined
  const args = JSON.parse(joined(events.filter(e => (e.type === 'TOOL_CALL_ARGS' || e.type === 'TOOL_CALL_START') && (e.toolCallId === start.toolCallId)), 'TOOL_CALL_ARGS', 'delta'))
  return { toolCallId: start.toolCallId, args, raw: JSON.stringify(args) }
}

// One run, as the route makes it: the skip is applied by the server first, a fresh interviewer takes the thread.
async function run(who: Ctx, messages: Message[]) {
  applySkip(messages, who)
  const { agent } = createInterviewer(who)
  return collect(agent, input(messages as RunAgentInput['messages']))
}

const user = { id: 'm1', role: 'user', content: 'Continue the interview.' }
// The thread as the browser sends it: the server's own look-up is in it too, before the owner's answer.
const answerTo = (asked: NonNullable<ReturnType<typeof card>>, value: object): Message[] => [
  user,
  { id: `a-${asked.toolCallId}`, role: 'assistant', toolCalls: [{ id: 'look-up', function: { name: 'get_interview_state', arguments: '{}' } }, { id: asked.toolCallId, function: { name: 'ask_question', arguments: asked.raw } }] },
  { id: 'look-up-result', role: 'tool', toolCallId: 'look-up', content: '{"phase":"ask"}' },
  { id: `t-${asked.toolCallId}`, role: 'tool', toolCallId: asked.toolCallId, content: JSON.stringify(value) }
]

describe('the interview over AG-UI, with the scripted model', () => {
  it('first run: asks the first question of the bank, with its reason, and stops for the answer', async () => {
    const events = await run(ctx, [user])
    expect(types(events)[0]).toBe('RUN_STARTED')
    expect(types(events).at(-1)).toBe('RUN_FINISHED')
    expect(card(events)!.args).toMatchObject({ id: 'purpose.problem', section: 'Purpose', title: 'Why does the company exist?', recommendation: expect.stringContaining('bicycles'), why: expect.stringContaining('purpose') })
  })

  it('the answer becomes a draft decision in the brand book, and the next question follows', async () => {
    const first = card(await run(ctx, [user]))!
    const second = await run(ctx, answerTo(first, { answer: 'We repair bicycles that can still be saved.' }))
    expect(decisionsOf(brandOf(ctx).doc)).toEqual([{ n: 1, status: 'draft', text: 'We repair bicycles that can still be saved.', section: 'Purpose' }])
    expect(types(second)).toContain('TOOL_CALL_RESULT')
    expect(said(second)).toBe('Written down as a draft decision.')
    expect(card(second)!.args.id).toBe('purpose.refuse')
    expect(types(second).at(-1)).toBe('RUN_FINISHED')
  })

  it('a skipped question writes nothing, moves on, and is asked again after the others', async () => {
    const first = card(await run(ctx, [user]))!
    const after = await run(ctx, answerTo(first, { skipped: true }))
    expect(decisionsOf(brandOf(ctx).doc)).toEqual([])
    expect(card(after)!.args.id).toBe('purpose.refuse')
    expect(interviewState(ctx).progress[0]).toMatchObject({ skipped: 1, open: 2 })
  })

  it('a collaborator interviews only the section handed to them', async () => {
    ctx.store.assignSection(ctx.projectId, 'Audience', cas.user.id)
    expect(card(await run(cas, [user]))!.args.id).toBe('audience.who')
    expect(card(await run(ctx, [user]))!.args.section).toBe('Purpose')
  })

  it('walks the whole bank: 36 draft decisions, a valid brand.md with name, palette and fonts, then done', async () => {
    let events = await run(ctx, [user])
    for (let i = 0; i < QUESTIONS.length; i++) {
      const asked = card(events)
      expect(asked, `question ${i + 1} of ${QUESTIONS.length}`).toBeDefined()
      expect(asked!.args.id).toBe(QUESTIONS[i]!.id)
      events = await run(ctx, answerTo(asked!, { answer: asked!.args.recommendation }))
    }
    expect(card(events)).toBeUndefined()
    expect(said(events)).toContain('Every question is answered')
    const doc = brandOf(ctx).doc
    expect(decisionsOf(doc)).toHaveLength(QUESTIONS.length)
    expect(decisionsOf(doc).every(d => d.status === 'draft')).toBe(true)
    expect(facts(doc)).toMatchObject({ name: 'Spokes', status: 'draft', colours: [{ role: 'background' }, { role: 'text' }, { role: 'primary' }, { role: 'secondary' }, { role: 'highlight' }], fonts: [{ family: 'Fraunces', fallback: 'serif' }, { family: 'Inter', fallback: 'sans-serif' }] })
    const text = serializeDoc(doc)
    expect(checkText(text).issues).toEqual([])
    expect(text).toContain('# Spokes')
    expect(interviewState(ctx).phase).toBe('done')
  }, 60_000)

  it('streamRun turns every event into one server-sent-events frame', async () => {
    const { agent } = createInterviewer(ctx)
    const { body, contentType } = streamRun(agent, input([user] as RunAgentInput['messages']))
    expect(contentType).toBe('text/event-stream')
    const frames = (await new Response(body).text()).split('\n\n').filter(Boolean)
    expect(frames.every(f => f.startsWith('data: '))).toBe(true)
    expect(JSON.parse(frames[0]!.slice(6)).type).toBe('RUN_STARTED')
    expect(JSON.parse(frames.at(-1)!.slice(6)).type).toBe('RUN_FINISHED')
  })
})

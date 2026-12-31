import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it } from 'vitest'
import type { RunAgentInput } from '@ag-ui/core'
import { checkText, decisionsOf, facts, serializeDoc } from '../../server/interview/brand'
import { applySkip } from '../../server/interview/skip'
import type { Message } from '../../server/interview/skip'
import { brandOf, interviewState, writeDecision } from '../../server/interview/session'
import type { Ctx } from '../../server/interview/session'
import { MUSTS } from '../../server/interview/topics'
import { createInterviewer, withoutReasoning } from '../../server/utils/interviewer'
import { createStore, migrate } from '../../server/utils/store'
import { streamRun } from '../../server/utils/stream-run'
import { collect } from './collect'
import type { AgUiEvent } from './collect'

const askQuestion = {
  name: 'ask_question',
  description: 'Show the owner a question card.',
  parameters: { type: 'object', properties: { id: { type: 'string' }, section: { type: 'string' }, title: { type: 'string' }, body: { type: 'string' }, recommendation: { type: 'string' }, why: { type: 'string' } }, required: ['id', 'title', 'body', 'why'] }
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
  store.addContext(project.id, { kind: 'text', title: 'Description', extract: 'We repair bicycles that can still be saved, in Ghent.' })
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
  { id: 'look-up-result', role: 'tool', toolCallId: 'look-up', content: JSON.stringify(interviewState(ctx)) },
  { id: `t-${asked.toolCallId}`, role: 'tool', toolCallId: asked.toolCallId, content: JSON.stringify(value) }
]

describe('what a recommendation rests on', () => {
  const bare = () => {
    const store = ctx.store
    const project = store.createProject(ctx.user.id, 'Nameless')
    return { ...ctx, projectId: project.id, projectName: 'Nameless' } satisfies Ctx
  }

  it('without context or decisions the card has no recommendation', async () => {
    const who = bare()
    const state = interviewState(who)
    expect(state.next).toMatchObject({ basis: 'none' })
    expect(state.context).toEqual({ sources: 0, text: '' })
    const first = card(await run(who, [user]))!
    expect(first.args).toMatchObject({ id: 'audience.who', recommendation: '' })
  })

  it('the owner\'s context is what the interviewer reads, and the recommendation returns', async () => {
    const who = bare()
    who.store.addContext(who.projectId, { kind: 'url', title: 'Shop', url: 'https://shop.example/', extract: 'We fix bikes.' })
    const state = interviewState(who)
    expect(state.next?.basis).toBe('context')
    expect(state.context.text).toContain('From the website https://shop.example/')
    expect(state.context.text).toContain('We fix bikes.')
    expect(card(await run(who, [user]))!.args.recommendation).not.toBe('')
  })

  it('after a first decision the next question rests on the decisions', async () => {
    const who = bare()
    const first = card(await run(who, [user]))!
    await run(who, answerTo(first, { answer: 'We repair bicycles that can still be saved.' }))
    expect(interviewState(who).next?.basis).toBe('decisions')
  })

  it('a decision with a placeholder in brackets is refused', async () => {
    const who = bare()
    expect(() => writeDecision(who, { settles: ['purpose.problem'], text: 'It helps [customer group] solve [problem].' })).toThrow(/placeholder/)
  })
})

describe('the interview over AG-UI, with the scripted model', () => {
  it('first run: asks for the first need of the first topic, with its reason, and stops for the answer', async () => {
    const events = await run(ctx, [user])
    expect(types(events)[0]).toBe('RUN_STARTED')
    expect(types(events).at(-1)).toBe('RUN_FINISHED')
    expect(card(events)!.args).toMatchObject({ id: 'audience.who', section: 'Audience', title: 'Who buys?', recommendation: expect.stringContaining('cyclists'), why: expect.stringContaining('real person') })
  })

  it('the answer becomes a draft decision in the brand book, and the next question follows', async () => {
    const first = card(await run(ctx, [user]))!
    const second = await run(ctx, answerTo(first, { answer: 'Daily cyclists in Ghent.' }))
    expect(decisionsOf(brandOf(ctx).doc)).toEqual([{ n: 1, status: 'draft', text: 'Daily cyclists in Ghent.', section: 'Audience' }])
    expect(types(second)).toContain('TOOL_CALL_RESULT')
    expect(said(second)).toBe('Written down as a draft decision.')
    expect(card(second)!.args.id).toBe('audience.moment')
    expect(types(second).at(-1)).toBe('RUN_FINISHED')
  })

  it('a skipped question writes nothing, moves on, and is asked again after the others', async () => {
    const first = card(await run(ctx, [user]))!
    const after = await run(ctx, answerTo(first, { skipped: true }))
    expect(decisionsOf(brandOf(ctx).doc)).toEqual([])
    expect(card(after)!.args.id).toBe('audience.moment')
    expect(interviewState(ctx).progress[0]).toMatchObject({ skipped: ['audience.who'], open: ['audience.moment', 'audience.meet'] })
  })

  it('a collaborator interviews only the section handed to them', async () => {
    ctx.store.assignSection(ctx.projectId, 'Audience', cas.user.id)
    expect(card(await run(cas, [user]))!.args.id).toBe('audience.who')
    expect(card(await run(ctx, [user]))!.args.section).toBe('Purpose')
  })

  it('settles every topic: a draft decision per need that knows what it rests on, a valid brand.md with name, palette and fonts, then done', async () => {
    let events = await run(ctx, [user])
    for (let i = 0; i < MUSTS.length; i++) {
      const asked = card(events)
      expect(asked, `need ${i + 1} of ${MUSTS.length}`).toBeDefined()
      expect(asked!.args.id).toBe(MUSTS[i]!.id)
      events = await run(ctx, answerTo(asked!, { answer: asked!.args.recommendation }))
    }
    expect(card(events)).toBeUndefined()
    expect(said(events)).toContain('Every part is complete')
    const doc = brandOf(ctx).doc
    expect(decisionsOf(doc)).toHaveLength(MUSTS.length)
    expect(decisionsOf(doc).every(d => d.status === 'draft')).toBe(true)
    expect(new Set(decisionsOf(doc).map(d => d.section)).size).toBe(11)
    expect(facts(doc)).toMatchObject({ name: 'Spokes', status: 'draft', colours: [{ role: 'background' }, { role: 'text' }, { role: 'primary' }, { role: 'secondary' }, { role: 'highlight' }], fonts: [{ family: 'Fraunces', fallback: 'serif' }, { family: 'Inter', fallback: 'sans-serif' }] })
    const text = serializeDoc(doc)
    expect(checkText(text).issues).toEqual([])
    expect(text).toContain('# Spokes')
    expect(interviewState(ctx).phase).toBe('done')
    // The first proof was built on who buys and on why the work matters.
    const numberOf = (id: string) => MUSTS.findIndex(n => n.id === id) + 1
    expect(ctx.store.listDecisionLinks(ctx.projectId).filter(l => l.decision === numberOf('positioning.proofs')).map(l => l.restsOn)).toEqual([numberOf('audience.who'), numberOf('purpose.problem')])
  }, 60_000)

  it('never shows the model the example answers, which are facts of another company', () => {
    expect(interviewState(ctx).next?.basis).toBe('context')
    const told = JSON.stringify(interviewState(ctx))
    for (const n of MUSTS) expect(told).not.toContain(n.example)
  })

  it('does not send the model its earlier thinking back', () => {
    const thread = [user, { id: 'r1', role: 'reasoning', content: 'Hm.', encryptedValue: 'x' }, { id: 'a1', role: 'assistant', content: 'Hello.' }]
    expect(withoutReasoning(thread).map(m => m.id)).toEqual(['m1', 'a1'])
  })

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

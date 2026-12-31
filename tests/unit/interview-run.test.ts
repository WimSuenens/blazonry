import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it } from 'vitest'
import type { RunAgentInput } from '@ag-ui/core'
import { checkText, decisionsOf, facts, serializeDoc } from '../../server/interview/brand'
import { applyAnswer } from '../../server/interview/answers'
import type { Message } from '../../server/interview/answers'
import { brandOf, dropDecision, interviewState, setColours, writeDecision } from '../../server/interview/session'
import type { Ctx } from '../../server/interview/session'
import { MUSTS } from '../../server/interview/topics'
import { createInterviewer, withoutReasoning } from '../../server/utils/interviewer'
import { createStore, migrate } from '../../server/utils/store'
import { streamRun } from '../../server/utils/stream-run'
import { collect } from './collect'
import type { AgUiEvent } from './collect'

const tools = ['ask_round', 'propose_topic'].map(name => ({ name, description: name, parameters: { type: 'object', properties: {} } }))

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

const input = (messages: RunAgentInput['messages']): RunAgentInput => ({ threadId: 't1', runId: crypto.randomUUID(), messages, tools, context: [], state: {}, forwardedProps: {} })
const types = (events: AgUiEvent[]) => events.map(e => e.type)
const joined = (events: AgUiEvent[], type: string, field: string) => events.filter(e => e.type === type).map(e => String(e[field])).join('')
const said = (events: AgUiEvent[]) => events.filter(e => e.type === 'TEXT_MESSAGE_CHUNK' || e.type === 'TEXT_MESSAGE_CONTENT').map(e => String(e.delta)).join('')
type Card = { id: string, title: string, recommendation: string, why: string, options?: { label: string }[] }
type Decision = { settles: string[], text: string, rests_on: number[] }
interface Shown { id: string, name: string, raw: string, args: { cards: Card[], decisions: Decision[], understood: string } }
// What the browser draws at the end of a run: a round of cards or a proposal.
const shown = (events: AgUiEvent[]): Shown | undefined => {
  const start = events.findLast(e => e.type === 'TOOL_CALL_START' && ['ask_round', 'propose_topic'].includes(String(e.toolCallName))) as { toolCallId: string, toolCallName: string } | undefined
  if (!start) return undefined
  const raw = joined(events.filter(e => e.toolCallId === start.toolCallId), 'TOOL_CALL_ARGS', 'delta')
  return { id: start.toolCallId, name: start.toolCallName, raw, args: JSON.parse(raw) }
}
const cards = (events: AgUiEvent[]) => shown(events)?.args.cards?.map(c => c.id)

// One run, as the route makes it: the server acts on the owner's word first, a fresh interviewer takes the thread.
async function run(who: Ctx, messages: Message[]) {
  const { agent } = createInterviewer(who)
  return collect(agent, input(applyAnswer(messages, who) as RunAgentInput['messages']))
}

const user = { id: 'm1', role: 'user', content: 'Continue the interview.' }
const reply = (to: Shown, value: object): Message[] => [
  user,
  { id: `a-${to.id}`, role: 'assistant', toolCalls: [{ id: to.id, function: { name: to.name, arguments: to.raw } }] },
  { id: `t-${to.id}`, role: 'tool', toolCallId: to.id, content: JSON.stringify(value) }
]
const typed: Record<string, string> = { 'purpose.problem': 'It repairs what can still be saved.', 'purpose.values': 'We repair before we replace.', 'personality.traits': 'Honest, handy, calm; not tough, not trendy.' }
const answers = (to: Shown) => ({ answers: to.args.cards.map(c => ({ id: c.id, answer: c.recommendation || typed[c.id] || 'City cyclists in Ghent.' })) })
const yes = (to: Shown) => ({ approved: true, decisions: to.args.decisions.map(d => ({ text: d.text })) })

describe('what a recommendation rests on', () => {
  const bare = () => {
    const store = ctx.store
    const project = store.createProject(ctx.user.id, 'Nameless')
    return { ...ctx, projectId: project.id, projectName: 'Nameless' } satisfies Ctx
  }

  it('without context or decisions no card has a recommendation', async () => {
    const who = bare()
    expect(interviewState(who)).toMatchObject({ next: { basis: 'none' }, context: { sources: 0, text: '' } })
    expect(shown(await run(who, [user]))!.args.cards.map(c => c.recommendation)).toEqual(['', '', ''])
  })

  it('the owner\'s context is what the interviewer reads, and the recommendation returns', async () => {
    const who = bare()
    who.store.addContext(who.projectId, { kind: 'url', title: 'Shop', url: 'https://shop.example/', extract: 'We fix bikes.' })
    const state = interviewState(who)
    expect(state.next?.basis).toBe('context')
    expect(state.context.text).toContain('From the website https://shop.example/')
    expect(shown(await run(who, [user]))!.args.cards[0]!.recommendation).not.toBe('')
  })

  it('a decision with a placeholder in brackets is refused', async () => {
    const who = bare()
    expect(() => writeDecision(who, { settles: ['purpose.problem'], text: 'It helps [customer group] solve [problem].' })).toThrow(/placeholder/)
  })
})

describe('the interview over AG-UI, with the scripted model', () => {
  it('first run: asks a round about the first topic, with reasons, and stops for the answers', async () => {
    const events = await run(ctx, [user])
    expect(types(events)[0]).toBe('RUN_STARTED')
    expect(types(events).at(-1)).toBe('RUN_FINISHED')
    expect(shown(events)).toMatchObject({ name: 'ask_round' })
    expect(shown(events)!.args.cards).toMatchObject([{ id: 'audience.who', title: 'Who buys?', recommendation: expect.stringContaining('cyclists'), why: expect.stringContaining('real person') }, { id: 'audience.moment' }, { id: 'audience.meet' }])
  })

  it('answers lead to a proposal and write nothing yet; the owner\'s yes writes the lines on screen, approved', async () => {
    const first = shown(await run(ctx, [user]))!
    const offered = shown(await run(ctx, reply(first, answers(first))))!
    expect(offered.name).toBe('propose_topic')
    expect(offered.args.decisions.map(d => d.settles)).toEqual([['audience.who'], ['audience.moment'], ['audience.meet']])
    expect(decisionsOf(brandOf(ctx).doc)).toEqual([])

    const lines = offered.args.decisions.map(d => ({ text: d.text }))
    lines[0] = { text: 'Daily cyclists in Ghent.' }
    const after = await run(ctx, reply(offered, { approved: true, decisions: [{ ...lines[0]!, checked: true }, ...lines.slice(1)] }))
    expect(decisionsOf(brandOf(ctx).doc)).toHaveLength(3)
    expect(decisionsOf(brandOf(ctx).doc)[0]).toEqual({ n: 1, status: 'approved', text: 'Daily cyclists in Ghent.', section: 'Audience' })
    expect(ctx.store.listAssumptions(ctx.projectId)).toEqual([2, 3])
    expect(cards(after)).toEqual(['purpose.problem', 'purpose.values'])
  })

  it('the same yes twice, after a failed run, writes once', async () => {
    const first = shown(await run(ctx, [user]))!
    const offered = shown(await run(ctx, reply(first, answers(first))))!
    applyAnswer(reply(offered, yes(offered)), ctx)
    applyAnswer(reply(offered, yes(offered)), ctx)
    expect(decisionsOf(brandOf(ctx).doc)).toHaveLength(3)
  })

  it('a proposal that cannot be written is refused whole, and the model hears why', () => {
    const proposal = (args: object): Shown => ({ id: 'p1', name: 'propose_topic', raw: JSON.stringify(args), args: args as Shown['args'] })
    const said = (args: object) => JSON.parse(String(applyAnswer(reply(proposal(args), { approved: true }), ctx).at(-1)!.content))
    const good = { settles: ['audience.who'], text: 'Cyclists.' }
    expect(said({ decisions: [good, { settles: ['naming.name'], text: 'The name is Spokes.' }] })).toMatchObject({ approved: false, problem: expect.stringContaining('"name"') })
    expect(said({ decisions: [good, { settles: ['audience.meet'], text: 'At [place].' }] }).problem).toMatch(/placeholder/)
    expect(said({ decisions: [good, { settles: ['nope'], text: 'x' }] }).problem).toMatch(/no need/)
    expect(said({}).problem).toMatch(/not complete/)
    // Empty fields a topic does not ask for are no reason to refuse.
    expect(said({ decisions: [good], name: '', colours: [], fonts: [] })).not.toHaveProperty('problem')
    dropDecision(ctx, 1, 'Only for this test.')
    setColours(ctx, [{ role: 'background', name: 'Paper', hex: '#FFFFFF' }, { role: 'text', name: 'Ink', hex: '#000000' }])
    expect(said({ decisions: [{ settles: ['colour.palette'], text: 'Copper.' }], colours: [{ role: 'primary', name: 'Copper', hex: '#B5532B' }, { role: 'text', name: 'Ink', hex: '#000000' }] }).problem).toMatch(/background/)
    expect(decisionsOf(brandOf(ctx).doc)).toEqual([])
    expect(facts(brandOf(ctx).doc).colours).toHaveLength(2)
  })

  it('a yes that solves a contradiction rewords the earlier decision and marks what rests on it', () => {
    writeDecision(ctx, { settles: ['purpose.problem'], text: 'Nobody works on Sunday.', approved: true })
    writeDecision(ctx, { settles: ['purpose.values'], text: 'We rest.', restsOn: [1], approved: true })
    const offered: Shown = { id: 'p1', name: 'propose_topic', raw: JSON.stringify({ decisions: [{ settles: ['audience.who'], text: 'We come every day.' }] }), args: {} as Shown['args'] }
    const messages = reply(offered, { approved: true, decisions: [{ text: 'We come every day.' }], changes: [{ n: 1, text: 'One person is on call on Sunday.', why: 'It could not both be true.' }] })
    applyAnswer(messages, ctx)
    applyAnswer(messages, ctx)
    expect(decisionsOf(brandOf(ctx).doc).map(d => [d.n, d.status, d.text]).sort()).toEqual([[1, 'approved', 'One person is on call on Sunday.'], [2, 'approved', 'We rest.'], [3, 'approved', 'We come every day.']])
    expect(ctx.store.listReviews(ctx.projectId)).toEqual([{ decision: 2, because: 1, why: '' }])
  })

  it('a collaborator cannot reword the owner\'s decision, and can leave the contradiction to the owner', () => {
    writeDecision(ctx, { settles: ['purpose.problem'], text: 'Nobody works on Sunday.', approved: true })
    ctx.store.assignSection(ctx.projectId, 'Audience', cas.user.id)
    const offered: Shown = { id: 'p1', name: 'propose_topic', raw: JSON.stringify({ decisions: [{ settles: ['audience.who'], text: 'We come every day.' }] }), args: {} as Shown['args'] }
    const say = (more: object) => JSON.parse(String(applyAnswer(reply(offered, { approved: true, ...more }), cas).at(-1)!.content))
    expect(say({ changes: [{ n: 1, text: 'Open on Sunday.', why: 'x' }] })).toMatchObject({ approved: false, problem: expect.stringContaining('not yours') })
    expect(decisionsOf(brandOf(ctx).doc)).toHaveLength(1)
    say({ leave: [{ line: 0, because: 1, why: 'Sunday.' }] })
    expect(ctx.store.listReviews(ctx.projectId)).toEqual([{ decision: 2, because: 1, why: 'Sunday.' }])
  })

  it('a skipped card writes nothing, is a named gap, and the rest goes on', async () => {
    const first = shown(await run(ctx, [user]))!
    const offered = shown(await run(ctx, reply(first, { answers: [{ id: 'audience.who', skipped: true }, ...answers(first).answers.slice(1)] })))!
    expect(offered.args.decisions.map(d => d.settles[0])).toEqual(['audience.moment', 'audience.meet'])
    expect(interviewState(ctx).progress[0]).toMatchObject({ skipped: ['audience.who'], open: ['audience.moment', 'audience.meet'] })
  })

  it('an owner who comes back after answering gets the proposal, not the questions again', async () => {
    const first = shown(await run(ctx, [user]))!
    applyAnswer(reply(first, answers(first)), ctx)
    expect(shown(await run(ctx, [user]))!.name).toBe('propose_topic')
  })

  it('a collaborator interviews only the topic handed to them, and their yes stays a draft', async () => {
    ctx.store.assignSection(ctx.projectId, 'Audience', cas.user.id)
    const first = shown(await run(cas, [user]))!
    expect(first.args.cards[0]!.id).toBe('audience.who')
    const offered = shown(await run(cas, reply(first, answers(first))))!
    await run(cas, reply(offered, yes(offered)))
    expect(decisionsOf(brandOf(ctx).doc).map(d => d.status)).toEqual(['draft', 'draft', 'draft'])
    expect(cards(await run(ctx, [user]))).toEqual(['purpose.problem', 'purpose.values'])
  })

  it('settles every topic: approved decisions that know what they rest on, a valid book with name, palette and fonts, then done', async () => {
    let events = await run(ctx, [user])
    const asked: string[] = []
    for (let i = 0; i < 40 && shown(events); i++) {
      const now = shown(events)!
      if (now.name === 'ask_round') asked.push(...now.args.cards.map(c => c.id))
      events = await run(ctx, reply(now, now.name === 'ask_round' ? answers(now) : yes(now)))
    }
    expect(said(events)).toContain('Every part is complete')
    // Details are never asked, and no need is asked twice.
    expect(asked).toEqual(MUSTS.filter(n => n.trait !== 'detail').map(n => n.id))
    const doc = brandOf(ctx).doc
    expect(decisionsOf(doc)).toHaveLength(MUSTS.length)
    expect(new Set(decisionsOf(doc).map(d => d.section)).size).toBe(11)
    expect(facts(doc)).toMatchObject({ name: 'Spokes', status: 'approved', version: 1, colours: [{ role: 'background' }, { role: 'text' }, { role: 'primary' }, { role: 'secondary' }, { role: 'highlight' }], fonts: [{ family: 'Fraunces', fallback: 'serif' }, { family: 'Inter', fallback: 'sans-serif' }] })
    expect(checkText(serializeDoc(doc)).issues).toEqual([])
    expect(interviewState(ctx).phase).toBe('done')
    const proof = decisionsOf(doc).filter(d => d.section === 'Positioning')[1]!.n
    expect(ctx.store.listDecisionLinks(ctx.projectId).filter(l => l.decision === proof).map(l => l.restsOn)).toEqual([1, 4])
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

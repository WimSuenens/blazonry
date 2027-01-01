import { HttpAgent } from '@ag-ui/client'
import type { Message, Tool } from '@ag-ui/core'
import type { Tally } from '~~/server/interview/plan'
import type { FontChoice } from '~~/server/interview/scene'

export interface Swatch { role: string, name: string, hex: string }
export interface Option { label: string, colours?: Swatch[], fonts?: FontChoice[] }
export interface Card { id: string, title: string, body: string, why: string, recommendation: string, from: string[], options: Option[], trait?: string, answer?: string }
export interface ProposedDecision { text: string, settles: string[], restsOn: number[], customers: boolean, detail: boolean, writes: boolean }
export interface Proposal { understood: string, decisions: ProposedDecision[], colours: Swatch[], fonts: FontChoice[] }
export type RoundAnswer = { id: string, answer: string } | { id: string, skipped: true }
export interface Line { text: string, checked: boolean }
export interface Party { id: string, section: string, text: string, locked: boolean }
export interface Contradiction { why: string, parties: Party[], options: { keep: string, changes: { id: string, text: string }[] }[] }
// How the owner solved the contradictions of a topic: the texts by id as they stand now, why the changed ones changed,
// the new lines a collaborator leaves to the owner, and the texts the owner said can stand together.
export interface Solved { texts: Record<string, string>, changed: Record<string, string>, leave: { line: number, because: number, why: string }[], held: string[][] }
export interface ToReview { n: number, section: string, text: string, because: { n: number, text: string | null, why: string }[] }
export type ProposalAnswer = { approved: true, decisions: Line[], changes?: { n: number, text: string, why: string }[], leave?: Solved['leave'], held?: Solved['held'] } | { answers: RoundAnswer[] } | { change: string }
export interface SectionProgress { section: string, open: string[], skipped: string[], settled: number, assignee: string | null, assigneeId: string | null }
export interface InterviewState {
  phase: 'ask' | 'revisit' | 'waiting' | 'done' | 'nothing'
  access: 'owner' | 'member'
  brand: { name: string, language: string, status: string }
  hasContext: boolean
  mine: Tally
  progress: SectionProgress[]
  waiting: { section: string, for: string[] }[]
  decisions: { n: number, section: string, status: string, text: string }[]
  assumptions: number[]
  reviews: ToReview[]
  next?: { sections: string[], basis: string, needs: { id: string, trait?: string, writes?: string }[] }
}

const string = { type: 'string' }
const colours = { type: 'array', items: { type: 'object', properties: { role: { type: 'string', enum: ['background', 'text', 'primary', 'secondary', 'highlight', 'accent'] }, name: string, hex: string }, required: ['role', 'name', 'hex'] } }
const FALLBACKS = ['serif', 'sans-serif', 'monospace', 'system-ui', 'cursive', 'fantasy']
const fonts = { type: 'array', items: { type: 'object', properties: { role: string, family: string, licence: { type: 'string', enum: ['open', 'licensed', 'system'] }, fallback: { type: 'string', enum: FALLBACKS } }, required: ['role', 'family', 'licence'] } }

// The cards and the proposal are tools the browser owns: the agent calls one, the browser draws it, and the owner's
// word goes back to the agent as the result of that call.
const askRound: Tool = {
  name: 'ask_round',
  description: 'Show the owner one to three cards that belong together. The owner goes through them one at a time and sends all answers at once.',
  parameters: {
    type: 'object',
    properties: {
      cards: {
        type: 'array',
        minItems: 1,
        maxItems: 3,
        items: {
          type: 'object',
          properties: {
            id: string, title: string, body: string, why: string, recommendation: string,
            from: { type: 'array', items: string },
            options: { type: 'array', maxItems: 4, items: { type: 'object', properties: { label: string, colours, fonts }, required: ['label'] } }
          },
          required: ['id', 'title', 'body', 'why']
        }
      }
    },
    required: ['cards']
  }
}
const proposeTopic: Tool = {
  name: 'propose_topic',
  description: 'Show the owner what you understand now and the decisions of this topic. When the owner approves, the server writes them down.',
  parameters: {
    type: 'object',
    properties: {
      understood: string,
      decisions: { type: 'array', minItems: 1, items: { type: 'object', properties: { settles: { type: 'array', items: string }, text: string, rests_on: { type: 'array', items: { type: 'integer' } } }, required: ['settles', 'text'] } },
      name: string,
      colours,
      fonts
    },
    required: ['understood', 'decisions']
  }
}

type RawCard = Partial<Omit<Card, 'answer' | 'trait'>>
interface RawProposal { understood?: string, decisions?: { settles?: string[], text?: string, rests_on?: number[] }[], colours?: Swatch[], fonts?: Proposal['fonts'] }

function parse<T>(text: unknown): T | null {
  try {
    return typeof text === 'string' && text ? JSON.parse(text, (_, value) => (typeof value === 'string' ? unescaped(value) : value)) as T : null
  } catch {
    return null
  }
}
const list = <T>(value: T[] | undefined | null): T[] => (Array.isArray(value) ? value : [])
// Whether there is a file is for the store to say, not for a model.
const namedFonts = (given: FontChoice[] | undefined): FontChoice[] => list(given).filter(f => typeof f?.family === 'string' && f.family.trim() && f.role)
  .map(f => ({ role: f.role, family: f.family.trim(), licence: f.licence, fallback: FALLBACKS.includes(f.fallback ?? '') ? f.fallback : undefined }))

export function useInterview(projectId: string) {
  const agent = new HttpAgent({ url: `/api/projects/${projectId}/interview`, threadId: crypto.randomUUID() })
  const messages = ref<Message[]>([])
  const busy = ref(false)
  const error = ref<string | null>(null)
  const state = ref<InterviewState | null>(null)

  const toolCalls = computed(() => messages.value.flatMap(m => m.role === 'assistant' ? m.toolCalls ?? [] : []))
  const resultOf = (id: string) => parse<{ answers?: RoundAnswer[] }>(messages.value.find(m => m.role === 'tool' && m.toolCallId === id)?.content)
  const traitOf = (id: string) => state.value?.next?.needs.find(n => n.id === id)?.trait

  // The rules a card keeps, whatever the model wrote: no recommendation where the owner answers first or where we know
  // nothing, none with a placeholder in it, and a source only when it exists.
  function toCard(raw: RawCard): Card | null {
    if (!raw.id || !raw.title) return null
    const trait = traitOf(raw.id)
    const proposed = (raw.recommendation ?? '').trim()
    const usable = proposed && trait !== 'own' && state.value?.next?.basis !== 'none' && !/\[[^\]]+\]/.test(proposed)
    const known = new Set(state.value?.decisions.map(d => `D${d.n}`))
    return {
      id: raw.id, title: raw.title, body: raw.body ?? '', why: raw.why ?? '', trait,
      recommendation: usable ? proposed : '',
      from: list(raw.from).filter(f => (f === 'context' ? state.value?.hasContext : known.has(f))),
      // Ready answers would steer the owner as much as a recommendation does.
      options: (trait === 'own' ? [] : list(raw.options)).filter(o => o?.label).map(o => ({ label: o.label, colours: list(o.colours).filter(c => /^#[0-9A-Fa-f]{6}$/.test(c?.hex ?? '')), fonts: namedFonts(o.fonts) }))
    }
  }
  // At most three cards, and a choice you have to see stands by itself.
  function together(cards: Card[]): Card[] {
    return cards[0]?.trait === 'alone' ? cards.slice(0, 1) : cards.filter(c => c.trait !== 'alone').slice(0, 3)
  }
  const cardsOf = (args: string) => list(parse<{ cards?: RawCard[] }>(args)?.cards).flatMap(c => toCard(c) ?? [])

  // What waits for the owner. Only once the run is over: then the state the rules rest on is the newest one.
  const pending = computed(() => {
    const last = toolCalls.value.at(-1)
    return !last || busy.value || resultOf(last.id) ? null : last
  })
  const round = computed(() => {
    if (pending.value?.function.name !== 'ask_round') return null
    const cards = together(cardsOf(pending.value.function.arguments))
    return cards.length ? { key: pending.value.id, cards } : null
  })
  const proposal = computed<(Proposal & { key: string }) | null>(() => {
    if (pending.value?.function.name !== 'propose_topic') return null
    const raw = parse<RawProposal>(pending.value.function.arguments)
    const needs = state.value?.next?.needs ?? []
    const decisions = list(raw?.decisions).filter(d => d.text).map((d) => {
      const settled = needs.filter(n => list(d.settles).includes(n.id))
      return {
        text: d.text!, settles: list(d.settles), restsOn: list(d.rests_on),
        customers: settled.some(n => n.trait === 'customers'),
        detail: settled.length > 0 && settled.every(n => n.trait === 'detail'),
        writes: settled.some(n => n.writes)
      }
    })
    return decisions.length ? { key: pending.value.id, understood: raw?.understood ?? '', decisions, colours: list(raw?.colours), fonts: namedFonts(raw?.fonts) } : null
  })
  // The cards of the topic in hand with the answers given, to go back to from the proposal.
  const answered = computed<Card[]>(() => {
    const needs = new Set(state.value?.next?.needs.map(n => n.id))
    const byId = new Map<string, Card>()
    for (const call of toolCalls.value) {
      const answers = list(resultOf(call.id)?.answers)
      const cards = call.function.name === 'ask_round' ? cardsOf(call.function.arguments) : [...byId.values()]
      for (const card of cards) {
        const given = answers.find(a => a.id === card.id)
        if (given && 'answer' in given && needs.has(card.id)) byId.set(card.id, { ...card, answer: given.answer })
      }
    }
    return [...byId.values()]
  })

  const said = computed(() => messages.value.findLast(m => m.role === 'assistant' && typeof m.content === 'string' && m.content)?.content as string | undefined)

  async function refresh() {
    state.value = await api<InterviewState>(`/api/projects/${projectId}/interview`)
  }

  async function run() {
    busy.value = true
    error.value = null
    try {
      await agent.runAgent({ tools: [askRound, proposeTopic] }, {
        onMessagesChanged: ({ messages: next }) => {
          messages.value = [...next]
        },
        onRunErrorEvent: ({ event }) => {
          error.value = event.message
        }
      })
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e)
    } finally {
      projectChanged()
      await refresh().catch(() => {})
      busy.value = false
    }
  }

  async function start() {
    agent.addMessage({ id: crypto.randomUUID(), role: 'user', content: 'Continue the interview.' })
    await run()
  }

  async function answer(toolCallId: string, value: { answers: RoundAnswer[] } | ProposalAnswer) {
    agent.addMessage({ id: crypto.randomUUID(), role: 'tool', toolCallId, content: JSON.stringify(value) })
    // Answered from here on, also when the run fails before it says anything.
    messages.value = [...agent.messages]
    await run()
  }

  return { busy, error, state, round, proposal, answered, said, refresh, start, answer, retry: run }
}

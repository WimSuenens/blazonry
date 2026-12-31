import { HttpAgent } from '@ag-ui/client'
import type { Message, Tool } from '@ag-ui/core'
import type { Tally } from '~~/server/interview/plan'

export interface QuestionCard { toolCallId: string, id: string, section: string, title: string, body: string, recommendation: string, why: string }
export interface DraftDecision { id: string, section: string, text: string, status: string }
export interface SectionProgress { section: string, open: string[], skipped: string[], settled: number, assignee: string | null, assigneeId: string | null }
export interface InterviewState {
  phase: 'ask' | 'revisit' | 'waiting' | 'done' | 'nothing'
  access: 'owner' | 'member'
  brand: { name: string, language: string, status: string }
  hasContext: boolean
  mine: Tally
  progress: SectionProgress[]
  waiting: { section: string, for: string[] }[]
  next?: { section: string }
}

// The question card is a tool the browser owns: the agent calls it, the browser draws it, and the owner's answer
// goes back to the agent as the result of that call.
const askQuestion: Tool = {
  name: 'ask_question',
  description: 'Show the owner one question card, with a recommended answer when there is a basis for one, and the reason we ask. The owner answers it, edits it, or skips it.',
  parameters: {
    type: 'object',
    properties: {
      id: { type: 'string' },
      section: { type: 'string' },
      title: { type: 'string' },
      body: { type: 'string' },
      recommendation: { type: 'string' },
      why: { type: 'string' }
    },
    required: ['id', 'section', 'title', 'body', 'why']
  }
}

type ToolCall = NonNullable<Extract<Message, { role: 'assistant' }>['toolCalls']>[number]

function parse<T>(text: string | undefined): T | null {
  try {
    return text ? JSON.parse(text) as T : null
  } catch {
    return null
  }
}

export function useInterview(projectId: string) {
  const agent = new HttpAgent({ url: `/api/projects/${projectId}/interview`, threadId: crypto.randomUUID() })
  const messages = ref<Message[]>([])
  const busy = ref(false)
  const error = ref<string | null>(null)
  const state = ref<InterviewState | null>(null)

  const toolCalls = computed(() => messages.value.flatMap(m => m.role === 'assistant' ? m.toolCalls ?? [] : []))
  const resultOf = (call: ToolCall) => messages.value.find(m => m.role === 'tool' && m.toolCallId === call.id)

  const asked = computed(() => toolCalls.value.filter(c => c.function.name === 'ask_question').flatMap((call) => {
    const args = parse<Omit<QuestionCard, 'toolCallId'>>(call.function.arguments)
    return args ? [{ call, args }] : []
  }))

  // What the server said the next question rests on, from the latest state it handed the model: "none" means we know
  // nothing of the company, and then no recommendation is shown, whatever the model wrote.
  const basis = computed(() => {
    for (const m of [...messages.value].reverse()) {
      if (m.role !== 'tool' || typeof m.content !== 'string') continue
      const value = parse<{ next?: { basis?: string }, state?: { next?: { basis?: string } } }>(m.content)
      const found = value?.next?.basis ?? value?.state?.next?.basis
      if (found) return found
    }
    return null
  })

  const question = computed<QuestionCard | null>(() => {
    const last = asked.value.at(-1)
    if (!last || resultOf(last.call)) return null
    const { args } = last
    if (!args.title) return null
    const proposed = (args.recommendation ?? '').trim()
    const usable = proposed && basis.value !== 'none' && !/\[[^\]]+\]/.test(proposed)
    return { toolCallId: last.call.id, ...args, recommendation: usable ? proposed : '' }
  })

  // What was written down in this sitting, in the order it was written.
  const decisions = computed<DraftDecision[]>(() => toolCalls.value.flatMap((call) => {
    if (call.function.name !== 'write_decision') return []
    const result = resultOf(call)
    const args = parse<{ text: string }>(call.function.arguments)
    const written = result && result.role === 'tool' ? parse<{ id: string, status: string, section: string }>(typeof result.content === 'string' ? result.content : undefined) : null
    return args && written?.id ? [{ id: written.id, status: written.status, section: written.section, text: args.text }] : []
  }))

  const said = computed(() => messages.value.findLast(m => m.role === 'assistant' && typeof m.content === 'string' && m.content)?.content as string | undefined)

  async function refresh() {
    state.value = await api<InterviewState>(`/api/projects/${projectId}/interview`)
  }

  async function run() {
    busy.value = true
    error.value = null
    try {
      await agent.runAgent({ tools: [askQuestion] }, {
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
      busy.value = false
      projectChanged()
      await refresh().catch(() => {})
    }
  }

  async function start() {
    agent.addMessage({ id: crypto.randomUUID(), role: 'user', content: 'Continue the interview.' })
    await run()
  }

  async function answer(card: QuestionCard, value: { answer: string } | { skipped: true }) {
    agent.addMessage({ id: crypto.randomUUID(), role: 'tool', toolCallId: card.toolCallId, content: JSON.stringify(value) })
    // The card is answered from here on, also when the run fails before it says anything.
    messages.value = [...agent.messages]
    await run()
  }

  return { messages, busy, error, state, question, decisions, said, refresh, start, answer, retry: run }
}

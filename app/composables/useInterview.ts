import { HttpAgent } from '@ag-ui/client'
import type { Message, Tool } from '@ag-ui/core'

export interface QuestionCard { toolCallId: string, id: string, title: string, body: string, recommendation: string }
export interface DraftDecision { id: string, section: string, text: string, status: string }

// The question card is a tool the browser owns: the agent calls it, the browser draws it, and the owner's answer
// goes back to the agent as the result of that call.
const askQuestion: Tool = {
  name: 'ask_question',
  description: 'Show the owner one question card with a recommended answer. The owner answers it, or edits it, or skips it.',
  parameters: {
    type: 'object',
    properties: {
      id: { type: 'string' },
      title: { type: 'string' },
      body: { type: 'string' },
      recommendation: { type: 'string' }
    },
    required: ['id', 'title', 'body', 'recommendation']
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

export function useInterview() {
  const agent = new HttpAgent({ url: '/api/agent', threadId: crypto.randomUUID() })
  const messages = ref<Message[]>([])
  const busy = ref(false)
  const error = ref<string | null>(null)

  const toolCalls = computed(() => messages.value.flatMap(m => m.role === 'assistant' ? m.toolCalls ?? [] : []))
  const resultOf = (call: ToolCall) => messages.value.find(m => m.role === 'tool' && m.toolCallId === call.id)

  const question = computed<QuestionCard | null>(() => {
    const call = toolCalls.value.findLast(c => c.function.name === 'ask_question')
    if (!call || resultOf(call)) return null
    const args = parse<Omit<QuestionCard, 'toolCallId'>>(call.function.arguments)
    return args?.title && args.recommendation ? { toolCallId: call.id, ...args } : null
  })

  const decisions = computed<DraftDecision[]>(() => toolCalls.value.flatMap((call) => {
    if (call.function.name !== 'write_decision') return []
    const result = resultOf(call)
    const args = parse<{ section: string, text: string }>(call.function.arguments)
    const written = result && result.role === 'tool' ? parse<{ id: string, status: string }>(typeof result.content === 'string' ? result.content : undefined) : null
    return args && written ? [{ ...written, ...args }] : []
  }))

  const said = computed(() => messages.value.findLast(m => m.role === 'assistant' && typeof m.content === 'string' && m.content)?.content as string | undefined)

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
    }
  }

  async function start() {
    agent.addMessage({ id: crypto.randomUUID(), role: 'user', content: 'Start the interview.' })
    await run()
  }

  async function answer(card: QuestionCard, value: { answer: string } | { skipped: true }) {
    agent.addMessage({ id: crypto.randomUUID(), role: 'tool', toolCallId: card.toolCallId, content: JSON.stringify(value) })
    await run()
  }

  return { messages, busy, error, question, decisions, said, start, answer }
}

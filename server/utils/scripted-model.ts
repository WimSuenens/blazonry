import { QUESTIONS } from '../interview/bank'

// A language model that follows a fixed script, so the interview can be run and tested without a provider key.
// It speaks the AI SDK language model spec "v2", which Mastra accepts as a model.
type Part = Record<string, unknown>
type PromptMessage = { role: string, content: unknown }

const QUESTION_WRITES: Record<string, string | undefined> = Object.fromEntries(QUESTIONS.map(q => [q.id, q.writes]))

const usage = { inputTokens: 1, outputTokens: 1, totalTokens: 2 }

function lastToolResult(prompt: PromptMessage[]): { toolName: string, toolCallId: string, value: unknown } | null {
  const last = prompt[prompt.length - 1]
  if (!last || last.role !== 'tool' || !Array.isArray(last.content)) return null
  // One tool message can carry several results (the state the server looked up, then the owner's answer): the last is the one to answer.
  const part = (last.content as Part[]).findLast(p => p.type === 'tool-result')
  if (!part) return null
  const output = part.output as { value?: unknown } | undefined
  return { toolName: String(part.toolName), toolCallId: String(part.toolCallId), value: output && 'value' in output ? output.value : output }
}

function answerText(value: unknown): string {
  const parsed = typeof value === 'string' ? safeJson(value) : value
  if (parsed && typeof parsed === 'object' && 'answer' in parsed) return String((parsed as { answer: unknown }).answer)
  return typeof value === 'string' ? value : JSON.stringify(value)
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

function streamOf(parts: Part[]) {
  return new ReadableStream<Part>({
    start(controller) {
      for (const part of parts) controller.enqueue(part)
      controller.close()
    }
  })
}

function toolCall(id: string, name: string, input: object): Part[] {
  const json = JSON.stringify(input)
  return [
    { type: 'tool-input-start', id, toolName: name },
    { type: 'tool-input-delta', id, delta: json },
    { type: 'tool-input-end', id },
    { type: 'tool-call', toolCallId: id, toolName: name, input: json }
  ]
}

function reply(parts: Part[], finishReason: 'stop' | 'tool-calls') {
  return {
    stream: streamOf([
      { type: 'stream-start', warnings: [] },
      { type: 'response-metadata', id: 'scripted', modelId: 'scripted', timestamp: new Date(0) },
      ...parts,
      { type: 'finish', finishReason, usage }
    ])
  }
}

// The input of an earlier call of the assistant, found by its id.
function callInput(prompt: PromptMessage[], toolCallId: string): Record<string, unknown> {
  for (const message of prompt) {
    if (message.role !== 'assistant' || !Array.isArray(message.content)) continue
    const part = (message.content as Part[]).find(p => p.type === 'tool-call' && p.toolCallId === toolCallId)
    if (part) return (typeof part.input === 'string' ? safeJson(part.input) : part.input) as Record<string, unknown>
  }
  return {}
}

type Json = Record<string, unknown>
const asObject = (value: unknown): Json => {
  const parsed = typeof value === 'string' ? safeJson(value) : value
  return parsed && typeof parsed === 'object' ? parsed as Json : {}
}

const text = (id: string, delta: string): Part[] => [{ type: 'text-start', id }, { type: 'text-delta', id, delta }, { type: 'text-end', id }]

// What the scripted model fills in where a real model would use judgment: the palette and the fonts of the example
// answers in the question bank, and a name taken from "The name is X."
const PALETTE = [
  { role: 'background', name: 'Paper', hex: '#F5F2EA' }, { role: 'text', name: 'Ink', hex: '#1A1B22' },
  { role: 'primary', name: 'Copper', hex: '#B5532B' }, { role: 'secondary', name: 'Pine', hex: '#1F4D3A' }, { role: 'highlight', name: 'Yellow', hex: '#F2C94C' }
]
const FONTS = [{ role: 'heading', family: 'Fraunces', licence: 'open', fallback: 'serif' }, { role: 'body', family: 'Inter', licence: 'open', fallback: 'sans-serif' }]

function ask(next: Json): Part[] {
  return toolCall(`call-ask-${String(next.id)}-${next.revisit ? 'again' : 'first'}`, 'ask_question', { id: next.id, section: next.section, title: next.title, body: next.ask, recommendation: next.basis === 'none' ? '' : next.example, why: next.why })
}

const ending: Record<string, string> = {
  done: 'Every question is answered. The decisions are drafts until the owners approve them.',
  waiting: 'What is left rests on a section somebody else is answering. Come back when it is done.',
  nothing: 'No section is handed to you. Ask the owner.'
}

// Walks the real interview: asks what the state says is next, writes what the owner answers, fills the front matter
// where a question asks for it, and says so. A skipped question is not written; the next state shows what is next.
export function scriptedModel() {
  return {
    specificationVersion: 'v2' as const,
    provider: 'blazonry',
    modelId: 'scripted',
    supportedUrls: {},
    doGenerate() {
      throw new Error('The scripted model only streams.')
    },
    doStream({ prompt }: { prompt: PromptMessage[] }) {
      const result = lastToolResult(prompt)
      const call = (name: string, input: object) => Promise.resolve(reply(toolCall(`call-${name}-${prompt.length}`, name, input), 'tool-calls'))
      const next = (state: Json | undefined, lead: string) => {
        const parts: Part[] = lead ? text(`text-${prompt.length}`, lead) : []
        if (state?.next) return Promise.resolve(reply([...parts, ...ask(state.next as Json)], 'tool-calls'))
        return Promise.resolve(reply([...parts, ...text(`end-${prompt.length}`, ending[String(state?.phase)] ?? 'That is all for now.')], 'stop'))
      }
      if (!result) return call('get_interview_state', {})

      if (result.toolName === 'get_interview_state') return next(asObject(result.value), '')

      if (result.toolName === 'ask_question') {
        const asked = callInput(prompt, result.toolCallId)
        const value = asObject(result.value)
        if (value.skipped) return call('get_interview_state', {})
        return call('write_decision', { question: asked.id, text: answerText(result.value) })
      }

      if (result.toolName === 'write_decision' || result.toolName.startsWith('set_')) {
        const value = asObject(result.value)
        const written = result.toolName === 'write_decision' ? callInput(prompt, result.toolCallId) : null
        const writes = written ? QUESTION_WRITES[String(written.question)] : undefined
        if (writes === 'name') {
          const name = /\bis\s+([^\s.,;]+)/.exec(String(written!.text))?.[1]
          if (name) return call('set_name', { name })
        }
        if (writes === 'colours') return call('set_colours', { colours: PALETTE })
        if (writes === 'fonts') return call('set_fonts', { fonts: FONTS })
        return next(value.state as Json | undefined, 'Written down as a draft decision.')
      }
      return next(undefined, '')
    }
  }
}

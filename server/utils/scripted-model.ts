// A language model that follows a fixed script, so the interview can be run and tested without a provider key.
// It speaks the AI SDK language model spec "v2", which Mastra accepts as a model.
type Part = Record<string, unknown>
type PromptMessage = { role: string, content: unknown }

const usage = { inputTokens: 1, outputTokens: 1, totalTokens: 2 }

function lastToolResult(prompt: PromptMessage[]): { toolName: string, value: unknown } | null {
  const last = prompt[prompt.length - 1]
  if (!last || last.role !== 'tool' || !Array.isArray(last.content)) return null
  const part = (last.content as Part[]).find(p => p.type === 'tool-result')
  if (!part) return null
  const output = part.output as { value?: unknown } | undefined
  return { toolName: String(part.toolName), value: output && 'value' in output ? output.value : output }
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

// First turn: ask a question card. After the answer: write it down as a decision. After that: say so.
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
      if (result?.toolName === 'ask_question') {
        const text = answerText(result.value)
        return Promise.resolve(reply(toolCall('call-write', 'write_decision', { section: 'Purpose', text }), 'tool-calls'))
      }
      if (result?.toolName === 'write_decision') {
        return Promise.resolve(reply([
          { type: 'text-start', id: 'text-1' },
          { type: 'text-delta', id: 'text-1', delta: 'Written down as a draft decision.' },
          { type: 'text-end', id: 'text-1' }
        ], 'stop'))
      }
      return Promise.resolve(reply([
        ...toolCall('call-ask', 'ask_question', {
          id: 'purpose-1',
          title: 'Why does the company exist?',
          body: 'Name the one thing it does for its customers that nobody else does as well.',
          recommendation: 'It repairs bicycles that can still be saved instead of replacing them.'
        })
      ], 'tool-calls'))
    }
  }
}

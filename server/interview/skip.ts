import { Refused, skipQuestion } from './session'
import type { Ctx } from './session'

export type Message = { id: string, role: string, toolCallId?: string, content?: unknown, toolCalls?: { id: string, function: { name: string, arguments: string } }[] }

// A run starts when the browser adds the owner's answer to the thread. When that answer is "skip", the server puts
// the question aside itself, before the model is asked anything: skipping does not depend on what a model does.
export function applySkip(messages: Message[], ctx: Ctx) {
  const last = messages.at(-1)
  if (last?.role !== 'tool' || typeof last.content !== 'string') return
  let value: { skipped?: boolean }
  try {
    value = JSON.parse(last.content)
  } catch {
    return
  }
  if (!value.skipped) return
  const call = messages.flatMap(m => m.toolCalls ?? []).find(c => c.id === last.toolCallId && c.function.name === 'ask_question')
  if (!call) return
  try {
    skipQuestion(ctx, (JSON.parse(call.function.arguments) as { id: string }).id)
  } catch (error) {
    if (!(error instanceof Refused)) throw error
  }
}

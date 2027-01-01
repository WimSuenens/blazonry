import { Agent } from '@mastra/core/agent'
import { SUMMARY_SYSTEM } from '../context/summary'
import type { Ask } from '../context/summary'

type Model = ConstructorParameters<typeof Agent>[0]['model']

// Who summarises a document: the model of this person's interview, in a call of its own without tools, or the script when
// the installation has no model.
export function summariserFor(model: Model | undefined): Ask {
  const id = process.env.BLAZONRY_MODEL
  const chosen = model ?? (id && id.length > 0 ? (id as Model) : undefined)
  if (!chosen) return scripted
  const agent = new Agent({ id: 'summariser', name: 'Summariser', instructions: SUMMARY_SYSTEM, model: chosen })
  return async messages => (await agent.generate(messages, { abortSignal: AbortSignal.timeout(90_000) })).text
}

// The script cannot judge what matters: it takes the first three sentences.
const scripted: Ask = async ([first]) => {
  const text = first!.content.match(/<document>\n([\s\S]*)\n<\/document>/)?.[1] ?? ''
  return text.replace(/\s+/g, ' ').split(/(?<=[.!?])\s/).slice(0, 3).join(' ')
}

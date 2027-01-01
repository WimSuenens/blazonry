import { Agent } from '@mastra/core/agent'
import { TRANSLATE_SYSTEM } from '../interview/translate'
import type { Ask } from '../interview/translate'

type Model = ConstructorParameters<typeof Agent>[0]['model']

// Who translates: the model of this person's interview, in a call of its own, or the script when the installation has no
// model.
export function translatorFor(model: Model | undefined): Ask {
  const id = process.env.BLAZONRY_MODEL
  const chosen = model ?? (id && id.length > 0 ? (id as Model) : undefined)
  if (!chosen) return scripted
  const agent = new Agent({ id: 'translator', name: 'Translator', instructions: TRANSLATE_SYSTEM, model: chosen })
  return async messages => (await agent.generate(messages, { abortSignal: AbortSignal.timeout(90_000) })).text
}

// The script speaks no languages: it marks each line with the language it was asked for.
const scripted: Ask = async ([first]) => {
  const to = first!.content.match(/^Translate from .+ to (.+)\.$/m)?.[1] ?? ''
  const texts = first!.content.split('\n').filter(l => l.startsWith('{"id"')).map(l => JSON.parse(l) as { id: string, text: string })
  return JSON.stringify({ texts: texts.map(({ id, text }) => ({ id, text: `(${to}) ${text}` })) })
}

import { Agent } from '@mastra/core/agent'
import { CONTRADICTION_SYSTEM, contradictionPrompt } from '../interview/contradict'
import type { Judge } from '../interview/contradict'

type Model = ConstructorParameters<typeof Agent>[0]['model']

// Who reads the pairs: the model of this person's interview, in a call of its own without tools, or the script when the
// installation has no model.
export function checkerFor(model: Model | undefined): Judge {
  const id = process.env.BLAZONRY_MODEL
  const chosen = model ?? (id && id.length > 0 ? (id as Model) : undefined)
  if (!chosen) return scriptedJudge
  const agent = new Agent({ id: 'checker', name: 'Checker', instructions: CONTRADICTION_SYSTEM, model: chosen })
  return async input => (await agent.generate([{ role: 'user', content: contradictionPrompt(input) }], { abortSignal: AbortSignal.timeout(45_000) })).text
}

// The scripted model knows one contradiction: nobody works on Sunday, and we are there every day.
const scriptedJudge: Judge = async ({ subjects: [line], others, wide, solve, proposed, strict, added }) => {
  if (added) return JSON.stringify({ new: false })
  if (strict) return JSON.stringify({ clash: false, why: 'The scripted model sees none.' })
  if (proposed) return JSON.stringify({ sound: true })
  if (solve) return JSON.stringify({ options: [] })
  const closed = /nobody works on sunday/i
  const daily = /every day/i
  const other = wide ? undefined : others.find(o => (closed.test(line!.text) && daily.test(o.text)) || (daily.test(line!.text) && closed.test(o.text)))
  if (!line || !other) return JSON.stringify({ found: [] })
  const [shut, open] = closed.test(line.text) ? [line, other] : [other, line]
  return JSON.stringify({ found: [{
    ids: [line.id, other.id], verdict: 'conflict', quotes: { [shut.id]: shut.text.match(closed)![0], [open.id]: open.text.match(daily)![0] },
    why: 'Nobody can be there every day when nobody works on Sunday.',
    options: [
      { keep: shut.id, changes: [{ id: open.id, text: open.text.replace(daily, 'from Monday to Saturday') }] },
      { keep: open.id, changes: [{ id: shut.id, text: shut.text.replace(closed, 'On Sunday one person is on call') }] },
      { keep: 'both', changes: [{ id: shut.id, text: shut.text.replace(closed, 'Nobody works on Sunday, except for an emergency') }] }
    ]
  }] })
}

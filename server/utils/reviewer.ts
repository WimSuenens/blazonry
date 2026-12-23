import { Agent } from '@mastra/core/agent'
import { REVIEW_SYSTEM } from '../review/review'

type Model = ConstructorParameters<typeof Agent>[0]['model']

// What the review route asks a model with, as the drawing routes do: the person's own key, else the installation's. Without
// a model id in the environment there is none, and the review says so and tests only what a script can measure.
export function reviewerFor(model: Model | undefined): ((messages: { role: 'user', content: string }[]) => Promise<string>) | null {
  const id = process.env.BLAZONRY_MODEL
  const chosen = model ?? (id && id.length > 0 ? (id as Model) : undefined)
  if (!chosen) return null
  const agent = new Agent({ id: 'reviewer', name: 'Reviewer', instructions: REVIEW_SYSTEM, model: chosen })
  return async messages => (await agent.generate(messages)).text
}

import { Agent } from '@mastra/core/agent'
import { SYSTEM } from '../drawing/logo'

type Model = ConstructorParameters<typeof Agent>[0]['model']

// What the drawing routes ask a model with: the person's own key when they have one, else the installation's. Without a
// model id in the environment there is no model, and the routes use the concepts Blazonry draws itself.
export function drawerFor(model: Model | undefined): ((messages: { role: 'user' | 'assistant', content: string }[]) => Promise<string>) | null {
  const id = process.env.BLAZONRY_MODEL
  const chosen = model ?? (id && id.length > 0 ? (id as Model) : undefined)
  if (!chosen) return null
  const agent = new Agent({ id: 'drawer', name: 'Drawer', instructions: SYSTEM, model: chosen })
  return async messages => (await agent.generate(messages)).text
}

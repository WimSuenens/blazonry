import { Agent } from '@mastra/core/agent'
import { createTool } from '@mastra/core/tools'
import { MastraAgent } from '@ag-ui/mastra'
import { z } from 'zod'
import { scriptedModel } from './scripted-model'

export interface Decision { id: string, section: string, text: string, status: 'draft' }

type Model = ConstructorParameters<typeof Agent>[0]['model']

// The model is a Mastra model id ("anthropic/claude-sonnet-5-5") or, without one, the scripted model.
export function resolveModel(id = process.env.BLAZONRY_MODEL): Model {
  return (id && id.length > 0 ? id : scriptedModel()) as Model
}

export function createInterviewer(options: { model?: Model, decisions?: Decision[] } = {}) {
  const decisions = options.decisions ?? []
  const writeDecision = createTool({
    id: 'write_decision',
    description: 'Write one counted decision into the brand book. It starts as a draft.',
    inputSchema: z.object({ section: z.string(), text: z.string() }),
    outputSchema: z.object({ id: z.string(), status: z.literal('draft') }),
    execute: async ({ section, text }) => {
      const id = `D${decisions.length + 1}`
      decisions.push({ id, section, text, status: 'draft' })
      return { id, status: 'draft' as const }
    }
  })
  const agent = new Agent({
    id: 'interviewer',
    name: 'Interviewer',
    instructions: 'You interview the owner of a company about its brand. Show each question with the ask_question tool and a recommended answer. When the owner answers, write the answer down with write_decision.',
    model: options.model ?? resolveModel(),
    tools: { write_decision: writeDecision }
  })
  return { agent: new MastraAgent({ agent, resourceId: 'spike', streamServerToolCalls: true }), decisions }
}

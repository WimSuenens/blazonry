import { Agent } from '@mastra/core/agent'
import { createTool } from '@mastra/core/tools'
import { MastraAgent } from '@ag-ui/mastra'
import { z } from 'zod'
import { INSTRUCTIONS } from '../interview/instructions'
import { interviewState, measureContrast } from '../interview/session'
import type { Ctx } from '../interview/session'
import { scriptedModel } from './scripted-model'

type Model = ConstructorParameters<typeof Agent>[0]['model']

// The model is a Mastra model id ("anthropic/claude-sonnet-5-5") or, without one, the scripted model.
export function resolveModel(id = process.env.BLAZONRY_MODEL): Model {
  return (id && id.length > 0 ? id : scriptedModel()) as Model
}

// The thread for the model, without what it thought in earlier runs. A provider takes its thinking back only exactly as
// it was, and the adapter cannot rebuild that when one run had several steps: Anthropic then refuses every next run.
// Nothing is lost, because the interview stands in the database and the model reads it first.
export const withoutReasoning = <T extends { role: string }>(messages: T[]): T[] => messages.filter(m => m.role !== 'reasoning')

// One interviewer for one person on one project. It reads the state and measures; it writes nothing.
// The round of cards and the proposal are tools the browser owns, and the server writes what the owner says yes to
// (interview/answers.ts).
export function createInterviewer(ctx: Ctx, options: { model?: Model } = {}) {
  const tools = {
    get_interview_state: createTool({
      id: 'get_interview_state',
      description: 'The state of the interview for this person: the phase, the topic with what it must still yield and why we ask it, the decisions so far and what they rest on, what the owner told us about the company (context) and the progress. Call it first, and whenever you need to know what is next.',
      inputSchema: z.object({}),
      execute: async () => interviewState(ctx)
    }),
    measure_contrast: createTool({
      id: 'measure_contrast',
      description: 'Measure the contrast ratio of every pair of a palette and say what each pair may be used for. Call it before you propose any Colour decision.',
      inputSchema: z.object({ colours: z.array(z.object({ role: z.string(), hex: z.string().regex(/^#[0-9A-Fa-f]{6}$/) })).min(2) }),
      execute: async ({ colours }) => ({ pairs: measureContrast(colours) })
    })
  }
  const agent = new Agent({ id: 'interviewer', name: 'Interviewer', instructions: INSTRUCTIONS, model: options.model ?? resolveModel(), tools })
  return { agent: new MastraAgent({ agent, resourceId: `${ctx.projectId}:${ctx.user.id}`, streamServerToolCalls: true }) }
}

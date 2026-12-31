import { Agent } from '@mastra/core/agent'
import { createTool } from '@mastra/core/tools'
import { MastraAgent } from '@ag-ui/mastra'
import { z } from 'zod'
import { INSTRUCTIONS } from '../interview/instructions'
import { interviewState, measureContrast, setColours, setFonts, setName, writeDecision } from '../interview/session'
import type { Ctx } from '../interview/session'
import { scriptedModel } from './scripted-model'

type Model = ConstructorParameters<typeof Agent>[0]['model']

// The model is a Mastra model id ("anthropic/claude-sonnet-5-5") or, without one, the scripted model.
export function resolveModel(id = process.env.BLAZONRY_MODEL): Model {
  return (id && id.length > 0 ? id : scriptedModel()) as Model
}

const colour = z.object({ role: z.string().min(1), name: z.string().min(1), hex: z.string().regex(/^#[0-9A-Fa-f]{6}$/) })
const font = z.object({ role: z.string().min(1), family: z.string().min(1), licence: z.enum(['open', 'licensed', 'system']), file: z.string().optional(), fallback: z.enum(['serif', 'sans-serif', 'monospace', 'system-ui', 'cursive', 'fantasy']).optional() })

// The thread for the model, without what it thought in earlier runs. A provider takes its thinking back only exactly as
// it was, and the adapter cannot rebuild that when one run had several steps: Anthropic then refuses every next run.
// Nothing is lost, because the interview stands in the database and the model reads it first.
export const withoutReasoning = <T extends { role: string }>(messages: T[]): T[] => messages.filter(m => m.role !== 'reasoning')

// One interviewer for one person on one project. Its tools act on that project's brand book through the same rules
// as everything else (session.ts); the question card is a tool the browser owns.
export function createInterviewer(ctx: Ctx, options: { model?: Model } = {}) {
  const withState = <T extends object>(result: T) => ({ ...result, state: interviewState(ctx) })
  const tools = {
    get_interview_state: createTool({
      id: 'get_interview_state',
      description: 'The state of the interview for this person: the phase, the topic with what it must still yield and why we ask it, the decisions so far and what they rest on, what the owner told us about the company (context) and the progress. Call it first, and whenever you need to know what is next.',
      inputSchema: z.object({}),
      execute: async () => interviewState(ctx)
    }),
    write_decision: createTool({
      id: 'write_decision',
      description: 'Write the owner\'s answer as one counted decision: the needs it settles, all of one topic, and the numbers of the earlier decisions it rests on. It starts as a draft. Returns the new state, including the next topic.',
      inputSchema: z.object({ settles: z.array(z.string()).min(1), text: z.string(), rests_on: z.array(z.number().int().positive()).optional() }),
      execute: async ({ settles, text, rests_on: restsOn }) => withState(writeDecision(ctx, { settles, text, restsOn }))
    }),
    set_name: createTool({
      id: 'set_name',
      description: 'Set the name of the brand, after the owner chose one in Naming.',
      inputSchema: z.object({ name: z.string().min(1).max(100) }),
      execute: async ({ name }) => {
        setName(ctx, name)
        return withState({ ok: true })
      }
    }),
    set_colours: createTool({
      id: 'set_colours',
      description: 'Set the palette of the brand: every colour with its role, name and hex value. Replaces the list. It needs a background and a text role.',
      inputSchema: z.object({ colours: z.array(colour).min(2).max(8) }),
      execute: async ({ colours }) => {
        setColours(ctx, colours)
        return withState({ ok: true })
      }
    }),
    set_fonts: createTool({
      id: 'set_fonts',
      description: 'Set the fonts of the brand: each with role, family, licence and, when known, a generic fallback family. Replaces the list.',
      inputSchema: z.object({ fonts: z.array(font).min(1).max(4) }),
      execute: async ({ fonts }) => {
        setFonts(ctx, fonts)
        return withState({ ok: true })
      }
    }),
    measure_contrast: createTool({
      id: 'measure_contrast',
      description: 'Measure the contrast ratio of every pair of a palette and say what each pair may be used for. Call it before writing any Colour decision.',
      inputSchema: z.object({ colours: z.array(z.object({ role: z.string(), hex: z.string().regex(/^#[0-9A-Fa-f]{6}$/) })).min(2) }),
      execute: async ({ colours }) => ({ pairs: measureContrast(colours) })
    })
  }
  const agent = new Agent({ id: 'interviewer', name: 'Interviewer', instructions: INSTRUCTIONS, model: options.model ?? resolveModel(), tools })
  return { agent: new MastraAgent({ agent, resourceId: `${ctx.projectId}:${ctx.user.id}`, streamServerToolCalls: true }) }
}

import { z } from 'zod'
import type { RunAgentInput } from '@ag-ui/core'
import { createInterviewer } from '../utils/interviewer'
import { streamRun } from '../utils/stream-run'

// One interviewer per user: the spike keeps its decisions in memory. It is made again when the user's key changes.
const interviewers = new Map<string, { version: string, interviewer: ReturnType<typeof createInterviewer> }>()

function interviewerFor(userId: string) {
  const modelId = process.env.BLAZONRY_MODEL
  // Without a model id the scripted model answers and no key is involved.
  const key = modelId ? modelKeyFor(userId) : { source: 'installation' as const }
  if (key.source === 'none') throw createError({ statusCode: 403, statusMessage: 'No model key is set for you. Ask the admin.' })
  const version = key.source === 'slot' ? key.version : key.source
  const cached = interviewers.get(userId)
  if (cached?.version === version) return cached.interviewer
  const model = key.source === 'slot' ? { id: modelId as `${string}/${string}`, apiKey: key.apiKey } : undefined
  const interviewer = createInterviewer(model ? { model } : {})
  interviewers.set(userId, { version, interviewer })
  return interviewer
}

const runInput = z.object({
  threadId: z.string().min(1),
  runId: z.string().min(1),
  messages: z.array(z.object({ id: z.string(), role: z.string() }).passthrough()),
  tools: z.array(z.unknown()).default([]),
  context: z.array(z.unknown()).default([]),
  state: z.unknown().optional(),
  forwardedProps: z.unknown().optional()
}).passthrough()

export default defineEventHandler(async (event) => {
  const user = requireUser(event)
  const interviewer = interviewerFor(user.id)
  const parsed = runInput.safeParse(await readBody(event))
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: 'Invalid run input', data: parsed.error.issues })
  const { body, contentType } = streamRun(interviewer.agent, parsed.data as unknown as RunAgentInput, getHeader(event, 'accept') ?? undefined)
  setResponseHeaders(event, { 'Content-Type': contentType, 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' })
  return sendStream(event, body)
})

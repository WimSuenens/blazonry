import { z } from 'zod'
import type { RunAgentInput } from '@ag-ui/core'
import { createInterviewer } from '../utils/interviewer'
import { streamRun } from '../utils/stream-run'

// One interviewer for the whole process: the spike keeps its decisions in memory.
const interviewer = createInterviewer()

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
  const parsed = runInput.safeParse(await readBody(event))
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: 'Invalid run input', data: parsed.error.issues })
  const { body, contentType } = streamRun(interviewer.agent, parsed.data as unknown as RunAgentInput, getHeader(event, 'accept') ?? undefined)
  setResponseHeaders(event, { 'Content-Type': contentType, 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' })
  return sendStream(event, body)
})

import { describe, expect, it } from 'vitest'
import type { RunAgentInput } from '@ag-ui/core'
import { createInterviewer } from '../../server/utils/interviewer'
import { streamRun } from '../../server/utils/stream-run'
import { collect } from './collect'

const askQuestion = {
  name: 'ask_question',
  description: 'Show the owner a question card.',
  parameters: { type: 'object', properties: { id: { type: 'string' }, title: { type: 'string' }, body: { type: 'string' }, recommendation: { type: 'string' } }, required: ['id', 'title', 'body', 'recommendation'] }
}

function input(messages: RunAgentInput['messages']): RunAgentInput {
  return { threadId: 't1', runId: crypto.randomUUID(), messages, tools: [askQuestion], context: [], state: {}, forwardedProps: {} }
}

const types = (events: { type: string }[]) => events.map(e => e.type)

describe('the interview over AG-UI, with the scripted model', () => {
  it('first run: streams a question card as a tool call and stops for the answer', async () => {
    const { agent } = createInterviewer()
    const events = await collect(agent, input([{ id: 'm1', role: 'user', content: 'Start the interview.' }]))
    expect(types(events)[0]).toBe('RUN_STARTED')
    expect(types(events).at(-1)).toBe('RUN_FINISHED')
    const start = events.find(e => e.type === 'TOOL_CALL_START') as unknown as { toolCallName: string, toolCallId: string }
    expect(start.toolCallName).toBe('ask_question')
    const args = events.filter(e => e.type === 'TOOL_CALL_ARGS').map(e => (e as unknown as { delta: string }).delta).join('')
    expect(JSON.parse(args)).toMatchObject({ id: 'purpose-1', recommendation: expect.stringContaining('bicycles') })
  })

  it('second run: the answer comes back as a tool result, becomes a draft decision, and the agent says so', async () => {
    const { agent, decisions } = createInterviewer()
    const first = await collect(agent, input([{ id: 'm1', role: 'user', content: 'Start the interview.' }]))
    const asked = first.find(e => e.type === 'TOOL_CALL_START') as unknown as { toolCallId: string }
    const args = first.filter(e => e.type === 'TOOL_CALL_ARGS').map(e => (e as unknown as { delta: string }).delta).join('')
    const second = await collect(agent, input([
      { id: 'm1', role: 'user', content: 'Start the interview.' },
      { id: 'm2', role: 'assistant', toolCalls: [{ id: asked.toolCallId, type: 'function', function: { name: 'ask_question', arguments: args } }] },
      { id: 'm3', role: 'tool', toolCallId: asked.toolCallId, content: JSON.stringify({ answer: 'We repair bicycles that can still be saved.' }) }
    ]))
    expect(decisions).toEqual([{ id: 'D1', section: 'Purpose', text: 'We repair bicycles that can still be saved.', status: 'draft' }])
    expect(types(second)).toContain('TOOL_CALL_RESULT')
    // The Mastra bridge sends text as the compact TEXT_MESSAGE_CHUNK; the AG-UI client expands it.
    const said = second.filter(e => e.type === 'TEXT_MESSAGE_CHUNK' || e.type === 'TEXT_MESSAGE_CONTENT').map(e => (e as unknown as { delta: string }).delta).join('')
    expect(said).toBe('Written down as a draft decision.')
    expect(types(second).at(-1)).toBe('RUN_FINISHED')
  })

  it('streamRun turns every event into one server-sent-events frame', async () => {
    const { agent } = createInterviewer()
    const { body, contentType } = streamRun(agent, input([{ id: 'm1', role: 'user', content: 'Start.' }]))
    expect(contentType).toBe('text/event-stream')
    const text = await new Response(body).text()
    const frames = text.split('\n\n').filter(Boolean)
    expect(frames.every(f => f.startsWith('data: '))).toBe(true)
    expect(JSON.parse(frames[0]!.slice(6)).type).toBe('RUN_STARTED')
    expect(JSON.parse(frames.at(-1)!.slice(6)).type).toBe('RUN_FINISHED')
  })
})

import { describe, expect, it } from 'vitest'
import type { RunAgentInput } from '@ag-ui/core'
import { streamRun } from '../../server/utils/stream-run'
import type { Runnable } from '../../server/utils/stream-run'

const input = { threadId: 't', runId: 'r', messages: [], tools: [], context: [], state: {}, forwardedProps: {} } as RunAgentInput
const frames = async (body: ReadableStream<Uint8Array>) => {
  const text = await new Response(body).text()
  return text.split('\n\n').filter(Boolean).map(f => JSON.parse(f.replace(/^data: /, '')) as { type: string })
}

describe('streamRun', () => {
  it('ends the stream after a run error, even when the agent never completes', async () => {
    let unsubscribed = false
    const agent: Runnable = {
      run: () => ({
        subscribe: (observer) => {
          observer.next({ type: 'RUN_STARTED', threadId: 't', runId: 'r' })
          observer.next({ type: 'RUN_ERROR', message: 'invalid x-api-key' })
          return {
            unsubscribe: () => {
              unsubscribed = true
            }
          }
        }
      })
    }
    const { body } = streamRun(agent, input)
    expect((await frames(body)).map(f => f.type)).toEqual(['RUN_STARTED', 'RUN_ERROR'])
    expect(unsubscribed).toBe(true)
  })

  it('keeps the stream open until the agent completes', async () => {
    const agent: Runnable = {
      run: () => ({
        subscribe: (observer) => {
          observer.next({ type: 'RUN_STARTED', threadId: 't', runId: 'r' })
          observer.next({ type: 'RUN_FINISHED', threadId: 't', runId: 'r' })
          observer.complete()
          return { unsubscribe: () => {} }
        }
      })
    }
    expect((await frames(streamRun(agent, input).body)).map(f => f.type)).toEqual(['RUN_STARTED', 'RUN_FINISHED'])
  })
})

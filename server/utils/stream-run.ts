import { EventEncoder } from '@ag-ui/encoder'
import type { RunAgentInput } from '@ag-ui/core'
// What a run needs from an agent: a stream of events it can subscribe to and cancel.
export interface Runnable {
  run: (input: RunAgentInput) => {
    subscribe: (observer: { next: (event: unknown) => void, error: (error: unknown) => void, complete: () => void }) => { unsubscribe: () => void }
  }
}

// One run as a server-sent-events body: every AG-UI event is one frame. Closing the reader stops the run.
export function streamRun(agent: Runnable, input: RunAgentInput, accept = 'text/event-stream') {
  const encoder = new EventEncoder({ accept })
  const bytes = new TextEncoder()
  let subscription: { unsubscribe: () => void } | undefined
  let ended = false
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const end = () => {
        ended = true
        subscription?.unsubscribe()
      }
      subscription = agent.run(input).subscribe({
        next: (event) => {
          if (ended) return
          controller.enqueue(bytes.encode(encoder.encode(event as never)))
          // A run that failed upstream (a refused key) says so and then goes quiet without completing: end the stream
          // here, or the browser waits for ever and offers no way to try again.
          if ((event as { type?: string }).type === 'RUN_ERROR') {
            end()
            controller.close()
          }
        },
        error: (error) => {
          if (!ended) controller.error(error)
        },
        complete: () => {
          if (!ended) controller.close()
        }
      })
      // The agent may have emitted its error before subscribe returned.
      if (ended) subscription.unsubscribe()
    },
    cancel() {
      ended = true
      subscription?.unsubscribe()
    }
  })
  return { body, contentType: encoder.getContentType() }
}

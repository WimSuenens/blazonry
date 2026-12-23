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
  let stop = () => {}
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const subscription = agent.run(input).subscribe({
        next: event => controller.enqueue(bytes.encode(encoder.encode(event as never))),
        error: error => controller.error(error),
        complete: () => controller.close()
      })
      stop = () => subscription.unsubscribe()
    },
    cancel() {
      stop()
    }
  })
  return { body, contentType: encoder.getContentType() }
}

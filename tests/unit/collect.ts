import type { Runnable } from '../../server/utils/stream-run'

type Input = Parameters<Runnable['run']>[0]
export interface AgUiEvent { type: string, [key: string]: unknown }

// Every event of one run, in order. Fails when the run fails.
export function collect(agent: Runnable, input: Input): Promise<AgUiEvent[]> {
  return new Promise((resolve, reject) => {
    const events: AgUiEvent[] = []
    agent.run(input).subscribe({
      next: event => events.push(event as AgUiEvent),
      error: reject,
      complete: () => resolve(events)
    })
  })
}

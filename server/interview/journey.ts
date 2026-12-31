// Where a project stands on its route: tell, decide, draw, approve, use. Pure: facts go in, the state of each step and
// the one next step come out. No step is ever locked; a step only says how far it is.
import type { Tally } from './plan'

export const STEPS = ['tell', 'decide', 'draw', 'approve', 'use'] as const
export type StepId = typeof STEPS[number]
export type StepState = 'empty' | 'started' | 'done'

export interface JourneyFacts {
  access: 'owner' | 'member' | 'admin-read'
  sources: number
  topics: Tally // the whole book for the owner, the topics handed to them for a collaborator
  mineOpen: number // what this person can still settle; the rest is handed to someone else
  logo: boolean
  drafts: number
  decided: number // decisions, draft or approved
  approved: boolean // the brand as a whole
}

export function journey(f: JourneyFacts): { steps: { id: StepId, state: StepState }[], next: StepId | null } {
  const { touched } = f.topics
  const state: Record<StepId, StepState> = {
    tell: f.sources ? 'done' : 'empty',
    decide: f.topics.topics > 0 && f.topics.open === 0 ? 'done' : touched ? 'started' : 'empty',
    draw: f.logo ? 'done' : 'empty',
    approve: f.approved ? 'done' : f.decided ? 'started' : 'empty',
    use: f.approved ? 'done' : 'empty'
  }
  return { steps: STEPS.map(id => ({ id, state: state[id] })), next: next() }

  function next(): StepId | null {
    if (f.access === 'admin-read') return null
    if (f.access === 'member') return f.mineOpen ? 'decide' : null
    if (f.approved) return 'use'
    if (!f.sources && !touched) return 'tell'
    if (f.mineOpen) return 'decide'
    return f.logo ? 'approve' : 'draw'
  }
}

// Where a project stands on its route: tell, decide, draw, approve, use. Pure: facts go in, the state of each step and
// the one next step come out. No step is ever locked; a step only says how far it is.
export const STEPS = ['tell', 'decide', 'draw', 'approve', 'use'] as const
export type StepId = typeof STEPS[number]
export type StepState = 'empty' | 'started' | 'done'

export interface JourneyFacts {
  access: 'owner' | 'member' | 'admin-read'
  sources: number
  questions: { total: number, answered: number, skipped: number, open: number }
  mineOpen: number // questions this person can answer now or later; the others are handed to someone else
  logo: boolean
  drafts: number
  decided: number // decisions, draft or approved
  approved: boolean // the brand as a whole
}

export function journey(f: JourneyFacts): { steps: { id: StepId, state: StepState }[], next: StepId | null } {
  const touched = f.questions.answered + f.questions.skipped > 0
  const state: Record<StepId, StepState> = {
    tell: f.sources ? 'done' : 'empty',
    decide: f.questions.total > 0 && f.questions.open === 0 ? 'done' : touched ? 'started' : 'empty',
    draw: f.logo ? 'done' : 'empty',
    approve: f.approved ? 'done' : f.decided ? 'started' : 'empty',
    use: f.approved ? 'done' : 'empty'
  }
  return { steps: STEPS.map(id => ({ id, state: state[id] })), next: next() }

  function next(): StepId | null {
    if (f.access === 'admin-read') return null
    if (f.access === 'member') return f.mineOpen ? 'decide' : null
    if (f.approved) return 'use'
    // Decisions without a single answered question: the book was imported, so nobody has to tell or answer it again.
    const imported = f.decided > 0 && !touched
    if (!imported && !f.sources && !touched) return 'tell'
    if (!imported && f.mineOpen) return 'decide'
    return f.logo ? 'approve' : 'draw'
  }
}

// What to ask next. Pure: the questions, what has been answered or skipped, and who holds which section go in; the
// next question and the progress come out. The agent never decides this, so skipping and delegating mean the same
// thing whichever model is behind the interviewer.
import { QUESTIONS, SECTION_ORDER } from './bank'
import type { Question, SectionName } from './bank'

export interface Viewer { userId: string, kind: 'owner' | 'member' }
export type Progress = { section: SectionName, total: number, answered: number, skipped: number, open: number, assignee: string | null }
export interface PlanInput {
  states: { questionId: string, state: 'answered' | 'skipped', at: string }[]
  assignments: { section: string, userId: string }[]
  viewer: Viewer
}
export type Phase = 'ask' | 'revisit' | 'waiting' | 'done' | 'nothing'
export interface Plan {
  phase: Phase
  next?: Question
  waiting: { section: SectionName, for: SectionName[] }[]
  progress: Progress[]
  mine: { total: number, answered: number, skipped: number, open: number }
}

// The sections a person may interview: the owner has every section that is not handed to someone, a collaborator only
// the sections handed to them.
export function mineSections(viewer: Viewer, assignments: PlanInput['assignments']): Set<string> {
  const assigned = new Map(assignments.map(a => [a.section, a.userId]))
  return new Set(SECTION_ORDER.map(s => s.section).filter(section => (viewer.kind === 'owner' ? !assigned.has(section) : assigned.get(section) === viewer.userId)))
}

export function plan({ states, assignments, viewer }: PlanInput): Plan {
  const byQuestion = new Map(states.map(s => [s.questionId, s]))
  const holder = new Map(assignments.map(a => [a.section, a.userId]))
  const mine = mineSections(viewer, assignments)
  const settled = (section: SectionName) => QUESTIONS.filter(item => item.section === section).every(item => byQuestion.has(item.id))

  const progress: Progress[] = SECTION_ORDER.map(({ section }) => {
    const items = QUESTIONS.filter(item => item.section === section)
    const state = (name: string) => items.filter(item => byQuestion.get(item.id)?.state === name).length
    return { section, total: items.length, answered: state('answered'), skipped: state('skipped'), open: items.length - state('answered') - state('skipped'), assignee: holder.get(section) ?? null }
  })
  const own = progress.filter(p => mine.has(p.section))
  const totals = { total: 0, answered: 0, skipped: 0, open: 0 }
  for (const p of own) for (const k of Object.keys(totals) as (keyof typeof totals)[]) totals[k] += p[k]

  const waitsFor = (section: SectionName) => SECTION_ORDER.find(s => s.section === section)!.waitsFor
  const open = QUESTIONS.filter(item => mine.has(item.section) && !byQuestion.has(item.id))
  const next = open.find(item => waitsFor(item.section).every(settled))
  if (next) return { phase: 'ask', next, waiting: [], progress, mine: totals }

  // Nothing is open and ready: go back to what was skipped, the longest-skipped first.
  const skipped = QUESTIONS.filter(item => mine.has(item.section) && byQuestion.get(item.id)?.state === 'skipped').sort((a, b) => byQuestion.get(a.id)!.at.localeCompare(byQuestion.get(b.id)!.at))
  if (open.length === 0 && skipped.length) return { phase: 'revisit', next: skipped[0], waiting: [], progress, mine: totals }

  // Something is open but a section it rests on is not settled yet (typically: handed to someone else).
  const waiting = [...new Set(open.map(item => item.section))].map(section => ({ section, for: waitsFor(section).filter(p => !settled(p)) }))
  if (waiting.length) return { phase: 'waiting', waiting, progress, mine: totals }
  return { phase: own.length === 0 ? 'nothing' : 'done', waiting: [], progress, mine: totals }
}

// What to ask about next. Pure: the topics, what has been settled or put aside, and who holds which topic go in; the
// next topic with its open needs, and the progress, come out. The interviewer chooses the question within the topic,
// never the topic, so skipping and delegating mean the same thing whichever model is behind it.
import { MUSTS, NEEDS, TOPICS } from './topics'
import type { Need, SectionName } from './topics'

export interface Viewer { userId: string, kind: 'owner' | 'member' }
// `open` and `skipped` name the gaps of a topic: what it must still yield, and what was put aside.
export type Progress = { section: SectionName, open: string[], skipped: string[], settled: number, assignee: string | null }
// Whole topics, for the person who looks: how many are theirs and how many have no gap left.
export interface Tally { topics: number, complete: number, open: number, touched: boolean }
export interface PlanInput {
  states: { questionId: string, state: 'answered' | 'skipped', at: string }[]
  assignments: { section: string, userId: string }[]
  viewer: Viewer
}
export type Phase = 'ask' | 'revisit' | 'waiting' | 'done' | 'nothing'
export interface Plan {
  phase: Phase
  // More than one section only when nothing but details is left in them: those are approved together.
  next?: { sections: SectionName[], needs: Need[], extras: Need[] }
  waiting: { section: SectionName, for: SectionName[] }[]
  progress: Progress[]
  mine: Tally
}

// The topics a person may interview: the owner has every topic that is not handed to someone, a collaborator only the
// ones handed to them.
export function mineSections(viewer: Viewer, assignments: PlanInput['assignments']): Set<string> {
  const assigned = new Map(assignments.map(a => [a.section, a.userId]))
  return new Set(TOPICS.map(s => s.section).filter(section => (viewer.kind === 'owner' ? !assigned.has(section) : assigned.get(section) === viewer.userId)))
}

export const tally = (progress: Progress[]): Tally => ({
  topics: progress.length,
  complete: progress.filter(p => !p.open.length && !p.skipped.length).length,
  open: progress.reduce((n, p) => n + p.open.length, 0),
  touched: progress.some(p => p.settled + p.skipped.length > 0)
})

export function plan({ states, assignments, viewer }: PlanInput): Plan {
  const byNeed = new Map(states.map(s => [s.questionId, s]))
  const holder = new Map(assignments.map(a => [a.section, a.userId]))
  const owned = mineSections(viewer, assignments)

  const progress: Progress[] = TOPICS.map(({ section }) => {
    const items = MUSTS.filter(item => item.section === section)
    const open = items.filter(item => !byNeed.has(item.id)).map(item => item.id)
    const skipped = items.filter(item => byNeed.get(item.id)?.state === 'skipped').map(item => item.id)
    return { section, open, skipped, settled: items.length - open.length - skipped.length, assignee: holder.get(section) ?? null }
  })
  const own = progress.filter(p => owned.has(p.section))
  const mine = tally(own)
  const base = { waiting: [], progress, mine }

  const blockers = (section: SectionName) => TOPICS.find(s => s.section === section)!.waitsFor.filter(s => progress.find(p => p.section === s)!.open.length > 0)
  const extras = (section: SectionName) => NEEDS.filter(item => item.section === section && !item.must && !byNeed.has(item.id))
  const open = own.filter(p => p.open.length)
  const ready = open.filter(p => !blockers(p.section).length)
  const needsOf = (p: Progress) => MUSTS.filter(item => p.open.includes(item.id))
  const onlyDetails = (p: Progress) => needsOf(p).every(item => item.trait === 'detail')
  if (ready[0]) {
    const topics = onlyDetails(ready[0]) ? ready.filter(onlyDetails) : [ready[0]]
    return { ...base, phase: 'ask', next: { sections: topics.map(p => p.section), needs: topics.flatMap(needsOf), extras: onlyDetails(ready[0]) ? [] : extras(ready[0].section) } }
  }

  // Nothing is open and ready: go back to what was put aside, the longest first.
  const skipped = MUSTS.filter(item => owned.has(item.section) && byNeed.get(item.id)?.state === 'skipped').sort((a, b) => byNeed.get(a.id)!.at.localeCompare(byNeed.get(b.id)!.at))
  if (!open.length && skipped.length) return { ...base, phase: 'revisit', next: { sections: [skipped[0]!.section], needs: [skipped[0]!], extras: [] } }

  // Something is open but a topic it rests on is not settled yet (typically: handed to someone else).
  if (open.length) return { ...base, phase: 'waiting', waiting: open.map(p => ({ section: p.section, for: blockers(p.section) })) }
  return { ...base, phase: own.length === 0 ? 'nothing' : 'done' }
}

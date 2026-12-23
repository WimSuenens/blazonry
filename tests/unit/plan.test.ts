import { describe, expect, it } from 'vitest'
import { QUESTIONS, SECTION_ORDER } from '../../server/interview/bank'
import { plan } from '../../server/interview/plan'
import type { PlanInput } from '../../server/interview/plan'

const owner = { userId: 'olga', kind: 'owner' as const }
const answered = (...ids: string[]) => ids.map((questionId, i) => ({ questionId, state: 'answered' as const, at: `2026-01-01T10:00:${String(i % 60).padStart(2, '0')}Z` }))
const input = (over: Partial<PlanInput> = {}): PlanInput => ({ states: [], assignments: [], viewer: owner, ...over })
const ofSection = (section: string) => QUESTIONS.filter(q => q.section === section).map(q => q.id)

describe('the question bank', () => {
  it('has unique ids, every section of the plan, and a reason to ask for each question', () => {
    expect(new Set(QUESTIONS.map(q => q.id)).size).toBe(QUESTIONS.length)
    for (const { section } of SECTION_ORDER) expect(ofSection(section).length, section).toBeGreaterThan(0)
    for (const q of QUESTIONS) {
      expect(q.why.length, q.id).toBeGreaterThan(40)
      expect(q.example.length, q.id).toBeGreaterThan(10)
    }
  })

  it('only waits for sections that come before it', () => {
    SECTION_ORDER.forEach(({ section, waitsFor }, i) => {
      for (const earlier of waitsFor) expect(SECTION_ORDER.findIndex(s => s.section === earlier), `${section} waits for ${earlier}`).toBeLessThan(i)
    })
  })
})

describe('what to ask next', () => {
  it('starts with the first question and moves down the bank as questions are answered', () => {
    expect(plan(input()).next?.id).toBe('purpose.problem')
    expect(plan(input({ states: answered('purpose.problem') })).next?.id).toBe('purpose.refuse')
  })

  it('does not ask what is answered, and counts progress', () => {
    const p = plan(input({ states: answered(...ofSection('Purpose')) }))
    expect(p.next?.section).toBe('Audience')
    expect(p.progress[0]).toMatchObject({ section: 'Purpose', total: 3, answered: 3, open: 0 })
    expect(p.mine.answered).toBe(3)
  })

  it('holds a section back until the sections it rests on are settled', () => {
    expect(plan(input({ states: answered(...ofSection('Purpose'), ...ofSection('Audience')) })).next?.section).toBe('Positioning')
    // Personality waits for Audience only, so with Audience open it is not asked yet.
    const states = answered(...ofSection('Purpose'), ...ofSection('Positioning'))
    expect(plan(input({ states })).next?.section).toBe('Audience')
  })

  it('treats a skipped question as put aside: it moves on, and comes back at the end, longest-skipped first', () => {
    const skipped = [{ questionId: 'purpose.refuse', state: 'skipped' as const, at: '2026-01-02T00:00:00Z' }, { questionId: 'audience.not', state: 'skipped' as const, at: '2026-01-01T00:00:00Z' }]
    const states = [...answered(...QUESTIONS.map(q => q.id).filter(id => !skipped.some(s => s.questionId === id))), ...skipped]
    const p = plan(input({ states }))
    expect(p.phase).toBe('revisit')
    expect(p.next?.id).toBe('audience.not')

    const mid = plan(input({ states: [...answered('purpose.problem'), skipped[0]!] }))
    expect(mid.phase).toBe('ask')
    expect(mid.next?.id).toBe('purpose.number')
    expect(mid.progress[0]).toMatchObject({ answered: 1, skipped: 1, open: 1 })
  })

  it('is done when everything is answered', () => {
    expect(plan(input({ states: answered(...QUESTIONS.map(q => q.id)) })).phase).toBe('done')
  })
})

describe('handing a section to a collaborator', () => {
  const cas = { userId: 'cas', kind: 'member' as const }
  const assignments = [{ section: 'Audience', userId: 'cas' }]

  it('takes the section out of the owner\'s interview, and into the collaborator\'s', () => {
    const forOwner = plan(input({ assignments, states: answered(...ofSection('Purpose')) }))
    expect(forOwner.next?.section).not.toBe('Audience')
    const forCas = plan(input({ assignments, viewer: cas }))
    expect(forCas.next?.id).toBe('audience.who')
    expect(forCas.mine.total).toBe(4)
    expect(forOwner.progress.find(p => p.section === 'Audience')?.assignee).toBe('cas')
  })

  it('makes the owner wait when everything left rests on the handed section', () => {
    const rest = QUESTIONS.filter(q => !['Audience', 'Positioning', 'Personality and tone', 'Core message', 'Rules', 'Naming', 'Colour', 'Type', 'Imagery'].includes(q.section))
    const p = plan(input({ assignments, states: answered(...rest.map(q => q.id)) }))
    expect(p.phase).toBe('waiting')
    expect(p.waiting.find(w => w.section === 'Positioning')?.for).toEqual(['Audience'])
  })

  it('lets the owner go on once the collaborator has answered', () => {
    const states = answered(...ofSection('Purpose'), ...ofSection('Audience'))
    expect(plan(input({ assignments, states })).next?.section).toBe('Positioning')
  })

  it('gives a collaborator with nothing handed to them nothing to ask', () => {
    expect(plan(input({ viewer: cas })).phase).toBe('nothing')
  })
})

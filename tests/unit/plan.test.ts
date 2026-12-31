import { describe, expect, it } from 'vitest'
import { SECTIONS } from '../../server/interview/brand'
import { plan } from '../../server/interview/plan'
import { INSTRUCTIONS } from '../../server/interview/instructions'
import type { PlanInput } from '../../server/interview/plan'
import { MUSTS, NEEDS, TOPICS } from '../../server/interview/topics'

const owner = { userId: 'olga', kind: 'owner' as const }
const answered = (...ids: string[]) => ids.map((questionId, i) => ({ questionId, state: 'answered' as const, at: `2026-01-01T10:00:${String(i % 60).padStart(2, '0')}Z` }))
const input = (over: Partial<PlanInput> = {}): PlanInput => ({ states: [], assignments: [], viewer: owner, ...over })
const mustsOf = (...sections: string[]) => MUSTS.filter(n => sections.includes(n.section)).map(n => n.id)

describe('the topics', () => {
  it('are the eleven sections of the book, each with something it must yield, and a reason to ask', () => {
    expect(TOPICS.map(t => t.section).sort()).toEqual([...SECTIONS].sort())
    expect(new Set(NEEDS.map(n => n.id)).size).toBe(NEEDS.length)
    for (const { section } of TOPICS) expect(mustsOf(section).length, section).toBeGreaterThan(0)
    for (const n of NEEDS) {
      expect(n.why.length, n.id).toBeGreaterThan(40)
      expect(n.example.length, n.id).toBeGreaterThan(10)
    }
  })

  it('only wait for topics that come before them', () => {
    TOPICS.forEach(({ section, waitsFor }, i) => {
      for (const earlier of waitsFor) expect(TOPICS.findIndex(t => t.section === earlier), `${section} waits for ${earlier}`).toBeLessThan(i)
    })
  })
})

describe('what to ask about next', () => {
  it('gives the topic with everything it still needs, and what may be worth asking', () => {
    const p = plan(input({ states: answered('audience.who') }))
    expect(p.next?.sections).toEqual(['Audience'])
    expect(p.next?.needs.map(n => n.id)).toEqual(['audience.moment', 'audience.meet'])
    expect(p.next?.extras.map(n => n.id)).toEqual(['audience.decide', 'audience.not'])
  })

  it('names the gaps, and never holds a topic open for an extra', () => {
    const p = plan(input({ states: answered(...mustsOf('Audience')) }))
    expect(p.next?.sections).toEqual(['Purpose'])
    expect(p.progress[0]).toMatchObject({ section: 'Audience', open: [], skipped: [], settled: 3 })
    expect(p.progress[1]).toMatchObject({ section: 'Purpose', open: ['purpose.problem', 'purpose.values'] })
    expect(p.mine).toMatchObject({ topics: 11, complete: 1, touched: true })
  })

  it('holds a topic back until the topics it rests on are settled', () => {
    expect(plan(input({ states: answered(...mustsOf('Audience', 'Purpose')) })).next?.sections).toEqual(['Positioning'])
    expect(plan(input({ states: answered(...mustsOf('Audience', 'Positioning')) })).next?.sections).toEqual(['Purpose'])
  })

  it('treats a skipped need as put aside: it moves on, stays a gap, and comes back at the end, longest-skipped first', () => {
    const skipped = [{ questionId: 'purpose.values', state: 'skipped' as const, at: '2026-01-02T00:00:00Z' }, { questionId: 'audience.meet', state: 'skipped' as const, at: '2026-01-01T00:00:00Z' }]
    const p = plan(input({ states: [...answered(...MUSTS.map(n => n.id).filter(id => !skipped.some(s => s.questionId === id))), ...skipped] }))
    expect(p.phase).toBe('revisit')
    expect(p.next?.needs.map(n => n.id)).toEqual(['audience.meet'])
    expect(p.mine).toMatchObject({ complete: 9, open: 0 })

    const mid = plan(input({ states: [...answered('audience.who'), skipped[1]!] }))
    expect(mid.phase).toBe('ask')
    expect(mid.next?.needs.map(n => n.id)).toEqual(['audience.moment'])
    expect(mid.progress[0]).toMatchObject({ open: ['audience.moment'], skipped: ['audience.meet'], settled: 1 })
  })

  it('brings topics with nothing but details together, so they are approved in one go', () => {
    const p = plan(input({ states: answered(...MUSTS.map(n => n.id).filter(id => !['imagery.shows', 'rules.never'].includes(id))) }))
    expect(p.next).toMatchObject({ sections: ['Imagery', 'Rules'], needs: [{ id: 'imagery.shows' }, { id: 'rules.never' }], extras: [] })
    // A topic with a question of its own stays by itself, details included.
    expect(plan(input({ states: answered(...mustsOf('Audience', 'Purpose', 'Positioning', 'Personality and tone', 'Core message', 'Naming')) })).next?.sections).toEqual(['Colour'])
  })

  it('does not bring back an extra that was skipped', () => {
    expect(plan(input({ states: [...answered(...MUSTS.map(n => n.id)), { questionId: 'purpose.refuse', state: 'skipped', at: '2026-01-01T00:00:00Z' }] })).phase).toBe('done')
  })
})

describe('handing a topic to a collaborator', () => {
  const cas = { userId: 'cas', kind: 'member' as const }
  const assignments = [{ section: 'Audience', userId: 'cas' }]

  it('takes the topic out of the owner\'s interview, and into the collaborator\'s', () => {
    const forOwner = plan(input({ assignments }))
    expect(forOwner.next?.sections).toEqual(['Purpose'])
    expect(forOwner.mine.topics).toBe(10)
    const forCas = plan(input({ assignments, viewer: cas }))
    expect(forCas.next?.sections).toEqual(['Audience'])
    expect(forCas.mine).toMatchObject({ topics: 1, complete: 0 })
    expect(forOwner.progress.find(p => p.section === 'Audience')?.assignee).toBe('cas')
  })

  it('makes the owner wait when everything left rests on the handed topic, and go on once it is settled', () => {
    const p = plan(input({ assignments, states: answered(...mustsOf('Purpose')) }))
    expect(p.phase).toBe('waiting')
    expect(p.waiting.find(w => w.section === 'Positioning')?.for).toEqual(['Audience'])
    expect(plan(input({ assignments, states: answered(...mustsOf('Purpose', 'Audience')) })).next?.sections).toEqual(['Positioning'])
  })

  it('gives a collaborator with nothing handed to them nothing to ask', () => {
    expect(plan(input({ viewer: cas })).phase).toBe('nothing')
  })
})

it('the instructions name only needs that exist', () => {
  const sections = [...new Set(NEEDS.map(n => n.id.split('.')[0]))].join('|')
  const named = [...INSTRUCTIONS.matchAll(new RegExp(`\\b(?:${sections})\\.[a-z]+\\b`, 'g'))].map(m => m[0])
  expect(named.length).toBeGreaterThan(5)
  for (const id of named) expect(NEEDS.map(n => n.id)).toContain(id)
})

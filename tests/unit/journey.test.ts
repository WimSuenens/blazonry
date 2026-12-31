import { describe, expect, it } from 'vitest'
import { journey } from '../../server/interview/journey'
import type { JourneyFacts } from '../../server/interview/journey'

const fresh: JourneyFacts = { access: 'owner', sources: 0, topics: { topics: 11, complete: 0, open: 20, touched: false }, mineOpen: 20, logo: false, drafts: 0, decided: 0, approved: false }
const answered = { topics: { topics: 11, complete: 10, open: 0, touched: true }, mineOpen: 0 }
const states = (f: JourneyFacts) => Object.fromEntries(journey(f).steps.map(s => [s.id, s.state]))

describe('the route of a project', () => {
  it('leads the owner from telling to using, one step at a time', () => {
    expect(journey(fresh).next).toBe('tell')
    expect(journey({ ...fresh, sources: 1 }).next).toBe('decide')
    expect(journey({ ...fresh, ...answered, decided: 34, drafts: 34 }).next).toBe('draw')
    expect(journey({ ...fresh, ...answered, decided: 35, drafts: 35, logo: true }).next).toBe('approve')
    expect(journey({ ...fresh, ...answered, decided: 35, logo: true, approved: true }).next).toBe('use')
  })

  it('does not send an owner back to telling once a question is answered or skipped', () => {
    expect(journey({ ...fresh, topics: { topics: 11, complete: 0, open: 19, touched: true }, mineOpen: 19 }).next).toBe('decide')
  })

  it('does not hold the owner at the questions someone else is answering, and still shows the step as started', () => {
    const f = { ...fresh, sources: 1, topics: { topics: 11, complete: 10, open: 3, touched: true }, mineOpen: 0, decided: 32, drafts: 32 }
    expect(journey(f).next).toBe('draw')
    expect(states(f).decide).toBe('started')
  })

  it('gives a collaborator only questions, and a reader nothing', () => {
    expect(journey({ ...fresh, access: 'member', mineOpen: 4 }).next).toBe('decide')
    expect(journey({ ...fresh, access: 'member', mineOpen: 0 }).next).toBeNull()
    expect(journey({ ...fresh, access: 'admin-read' }).next).toBeNull()
  })

  it('never calls the use step done while the brand is not approved', () => {
    expect(states({ ...fresh, ...answered, decided: 35, drafts: 1, logo: true })).toEqual({ tell: 'empty', decide: 'done', draw: 'done', approve: 'started', use: 'empty' })
  })

  it('has nothing to answer when no section is handed to a collaborator', () => {
    expect(states({ ...fresh, access: 'member', topics: { topics: 0, complete: 0, open: 0, touched: false }, mineOpen: 0 }).decide).toBe('empty')
  })
})

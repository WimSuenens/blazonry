import fs from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it } from 'vitest'
import { checkText, decisionsOf, facts, serializeDoc } from '../../server/interview/brand'
import { Refused, brandOf, dropDecision, importBook, interviewState, changeDecision, reviewDecision, keepAnswer, measureContrast, setColours, setFonts, setName, skipQuestion, writeDecision } from '../../server/interview/session'
import type { Ctx } from '../../server/interview/session'
import { migrations } from '../../server/db/migrations'
import { MUSTS } from '../../server/interview/topics'
import { createStore, migrate } from '../../server/utils/store'
import type { Store } from '../../server/utils/store'

let store: Store
let owner: Ctx
let cas: Ctx

beforeEach(() => {
  const db = new DatabaseSync(':memory:')
  migrate(db)
  store = createStore(db)
  const o = store.createUser({ email: 'o@example.org', name: 'Olga', role: 'owner' })
  const c = store.createUser({ email: 'c@example.org', name: 'Cas', role: 'collaborator' })
  const project = store.createProject(o.id, 'Bike shop')
  store.addMember(project.id, c.id)
  owner = { store, projectId: project.id, projectName: 'Bike shop', user: o, kind: 'owner' }
  cas = { store, projectId: project.id, projectName: 'Bike shop', user: c, kind: 'member' }
})

const needs = (who: Ctx) => interviewState(who).next?.needs.map(n => n.id)

describe('writing decisions', () => {
  it('writes the answer under the section of its question, as a draft, and moves the interview on', () => {
    expect(needs(owner)).toEqual(['audience.who', 'audience.moment', 'audience.meet'])
    expect(writeDecision(owner, { settles: ['purpose.problem'], text: 'It repairs bicycles that can still be saved.' })).toEqual({ id: 'D1', status: 'draft', section: 'Purpose', restsOn: [] })
    writeDecision(owner, { settles: ['audience.who', 'audience.moment'], text: 'Daily cyclists in Ghent whose chain just broke.' })
    expect(needs(owner)).toEqual(['audience.meet'])
    const text = serializeDoc(brandOf(owner).doc)
    expect(text).toContain('## Purpose\n- D1 [draft] It repairs bicycles that can still be saved.')
    expect(checkText(text).issues).toEqual([])
    expect(facts(brandOf(owner).doc).status).toBe('draft')
  })

  it('refuses a need that does not exist, two topics in one decision, and an answer that would break the file', () => {
    expect(() => writeDecision(owner, { settles: ['nope'], text: 'x' })).toThrow(Refused)
    expect(() => writeDecision(owner, { settles: [], text: 'x' })).toThrow(Refused)
    expect(() => writeDecision(owner, { settles: ['purpose.problem', 'audience.who'], text: 'x' })).toThrow(/one topic/)
    expect(() => writeDecision(owner, { settles: ['purpose.problem'], text: '# A heading' })).toThrow(Refused)
    expect(() => writeDecision(owner, { settles: ['purpose.problem'], text: '   ' })).toThrow(Refused)
    expect(decisionsOf(brandOf(owner).doc)).toEqual([])
    expect(store.listQuestionStates(owner.projectId)).toEqual([])
  })

  it('never reuses a number, even after a decision is removed', () => {
    writeDecision(owner, { settles: ['purpose.problem'], text: 'One.' })
    writeDecision(owner, { settles: ['purpose.refuse'], text: 'Two.' })
    dropDecision(owner, 2)
    expect(writeDecision(owner, { settles: ['purpose.number'], text: 'Three.' }).id).toBe('D3')
  })
})

describe('what a decision rests on', () => {
  beforeEach(() => {
    writeDecision(owner, { settles: ['audience.who'], text: 'One.' })
    writeDecision(owner, { settles: ['purpose.values'], text: 'Two.' })
  })
  const earlier = () => interviewState(owner).next?.earlier.map(d => [d.id, d.restsOn])

  it('is kept by number, and only names decisions that are in the book', () => {
    expect(writeDecision(owner, { settles: ['positioning.proofs'], text: 'Three.', restsOn: [2, 1, 2, 3, 99] }).restsOn).toEqual(['D2', 'D1'])
    expect(earlier()).toEqual(expect.arrayContaining([['D1', []], ['D2', []], ['D3', ['D1', 'D2']]]))
  })

  it('goes with a decision that is removed, and what that decision settled is a gap again', () => {
    writeDecision(owner, { settles: ['positioning.proofs'], text: 'Three.', restsOn: [1, 2] })
    dropDecision(owner, 2)
    expect(earlier()).toEqual([['D1', []], ['D3', ['D1']]])
    expect(interviewState(owner).progress.find(p => p.section === 'Purpose')?.open).toEqual(['purpose.problem', 'purpose.values'])
  })

  it('leaves a need settled while another decision still settles it', () => {
    writeDecision(owner, { settles: ['purpose.values'], text: 'A follow-up.' })
    dropDecision(owner, 2)
    expect(interviewState(owner).progress.find(p => p.section === 'Purpose')?.open).toEqual(['purpose.problem'])
  })

  it('survives an import for the decisions that come back word for word', () => {
    writeDecision(owner, { settles: ['positioning.proofs'], text: 'Three.', restsOn: [1, 2] })
    importBook(owner, serializeDoc(brandOf(owner).doc).replace('Two.', 'Two, changed.'))
    expect(store.listDecisionLinks(owner.projectId)).toEqual([{ decision: 3, restsOn: 1 }])
  })
})

describe('what is known before a topic is approved', () => {
  it('keeps an answer until its need is settled or put aside', () => {
    keepAnswer(owner, 'audience.who', ' Families in Ghent. ')
    keepAnswer(owner, 'audience.meet', 'On the phone.')
    const given = () => interviewState(owner).next?.needs.map(n => n.given)
    expect(given()).toEqual(['Families in Ghent.', undefined, 'On the phone.'])
    skipQuestion(owner, 'audience.meet')
    writeDecision(owner, { settles: ['audience.who'], text: 'Families in Ghent.' })
    expect(store.listNeedAnswers(owner.projectId).size).toBe(0)
    expect(() => keepAnswer(cas, 'audience.who', 'x')).toThrow(Refused)
  })

  it('reads where the owner stands before anything else, and that is a basis to recommend from', () => {
    expect(interviewState(owner)).toMatchObject({ context: { sources: 0, text: '' }, next: { basis: 'none' } })
    store.addContext(owner.projectId, { kind: 'text', title: 'Description', extract: 'We fix bikes.' })
    store.setStart(owner.projectId, { reason: 'A new website.', existing: '', recognised: 'The orange van.' })
    const { context, next } = interviewState(owner)
    expect(next?.basis).toBe('context')
    expect(context.sources).toBe(2)
    expect(context.text).toMatch(/^### Why the owner needs the brand now\nA new website\.\n\n### What customers recognise.*\nThe orange van\.\n\n### The owner's own words/)
  })
})

describe('a decision that changes', () => {
  const book = () => decisionsOf(brandOf(owner).doc).sort((a, b) => a.n - b.n)
  beforeEach(() => {
    writeDecision(owner, { settles: ['audience.who'], text: 'One.', approved: true })
    writeDecision(owner, { settles: ['purpose.problem'], text: 'Two.', restsOn: [1], approved: true })
    writeDecision(owner, { settles: ['positioning.proofs'], text: 'Three.', restsOn: [2], approved: true })
  })
  it('asks another look at what rests on it directly, and touches nothing else', () => {
    changeDecision(owner, 1, 'One, reworded.', 'Because.', true)
    expect(store.listReviews(owner.projectId)).toEqual([{ decision: 2, because: 1, why: '' }])
    expect(book().map(d => [d.text, d.status])).toEqual([['One, reworded.', 'approved'], ['Two.', 'approved'], ['Three.', 'approved']])
    // It holds: done. Reworded: approved by the owner's word, and the next one follows.
    reviewDecision(owner, 2, 'Two, reworded.')
    expect(store.listReviews(owner.projectId)).toEqual([{ decision: 3, because: 2, why: '' }])
    reviewDecision(owner, 3)
    expect(store.listReviews(owner.projectId)).toEqual([])
    expect(book()[1]).toMatchObject({ text: 'Two, reworded.', status: 'approved' })
    expect(() => reviewDecision(owner, 3)).toThrow(Refused)
  })
  it('the same text asks nothing; a decision that goes leaves its dependents to look at', () => {
    changeDecision(owner, 1, 'One.', 'Because.')
    expect(store.listReviews(owner.projectId)).toEqual([])
    dropDecision(owner, 1, 'Because.')
    expect(store.listReviews(owner.projectId)).toEqual([{ decision: 2, because: 1, why: '' }])
    dropDecision(owner, 2, 'Because.')
    expect(store.listReviews(owner.projectId)).toEqual([{ decision: 3, because: 2, why: '' }])
  })
  it('a collaborator looks only at their own topics', () => {
    changeDecision(owner, 1, 'Other.', 'Because.')
    expect(() => reviewDecision(cas, 2)).toThrow(Refused)
  })
})

describe('an assumption about customers', () => {
  it('stays with its decision until the owner checked it, and goes when the decision goes', () => {
    writeDecision(owner, { settles: ['audience.who'], text: 'One.', assumption: true })
    writeDecision(owner, { settles: ['audience.meet'], text: 'Two.', assumption: true })
    expect(store.listAssumptions(owner.projectId)).toEqual([1, 2])
    store.clearAssumption(owner.projectId, 1)
    dropDecision(owner, 2)
    expect(store.listAssumptions(owner.projectId)).toEqual([])
  })
})

describe('a project from before the topics', () => {
  // The database as it was: every migration but the last, with a book and the answers to the fixed questions.
  const old = (questions: string[], sections: object[]) => {
    const db = new DatabaseSync(':memory:')
    db.exec('PRAGMA foreign_keys = ON')
    db.exec('CREATE TABLE _migrations (id INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL)')
    for (const m of migrations.filter(m => m.id < 6)) {
      db.exec(m.sql)
      db.prepare('INSERT INTO _migrations VALUES (?, ?, ?)').run(m.id, m.name, 'then')
    }
    const before = createStore(db)
    const user = before.createUser({ email: 'o@example.org', name: 'Olga', role: 'owner' })
    const project = before.createProject(user.id, 'Old shop')
    before.saveBrand(project.id, { front: [], preamble: [], sections, trailing: true } as never, 1)
    for (const id of questions) before.setQuestionState(project.id, id, 'answered', user.id)
    migrate(db)
    return Object.fromEntries(createStore(db).listQuestionStates(project.id).map(s => [s.questionId, s.state]))
  }

  it('keeps a finished section finished, and only asks for the rest', () => {
    const states = old(['purpose.problem', 'purpose.refuse', 'purpose.number', 'audience.who'], [{ heading: 'Logo', lines: [{ d: 1, s: 'approved', t: 'Fins.' }] }])
    expect(states['purpose.values']).toBe('answered')
    expect(states['audience.moment']).toBeUndefined()
    expect(states['logo.sign']).toBe('answered')
  })

  it('asks about the logo when the book says nothing about it', () => {
    expect(old(['purpose.problem'], [{ heading: 'Logo', lines: [{ x: '' }] }])['logo.sign']).toBeUndefined()
  })
})

describe('skipping', () => {
  it('writes nothing, moves on, and brings the need back after the others', () => {
    skipQuestion(owner, 'audience.who')
    expect(decisionsOf(brandOf(owner).doc)).toEqual([])
    expect(needs(owner)).toEqual(['audience.moment', 'audience.meet'])
    expect(interviewState(owner).progress[0]).toMatchObject({ section: 'Audience', skipped: ['audience.who'], settled: 0 })

    for (const n of MUSTS.filter(n => n.id !== 'audience.who')) writeDecision(owner, { settles: [n.id], text: `Answer to ${n.id}.` })
    const back = interviewState(owner)
    expect(back.phase).toBe('revisit')
    expect(back.next).toMatchObject({ sections: ['Audience'], revisit: true, needs: [{ id: 'audience.who' }] })
    writeDecision(owner, { settles: ['audience.who'], text: 'Now answered.' })
    expect(interviewState(owner).phase).toBe('done')
  })

  it('does not undo an answer', () => {
    writeDecision(owner, { settles: ['purpose.problem'], text: 'Answered.' })
    skipQuestion(owner, 'purpose.problem')
    expect(store.listQuestionStates(owner.projectId)[0]).toMatchObject({ questionId: 'purpose.problem', state: 'answered' })
  })
})

describe('handing a section to a collaborator', () => {
  it('lets the collaborator answer that section only, and the owner everything else', () => {
    store.assignSection(owner.projectId, 'Audience', cas.user.id)
    expect(needs(cas)?.[0]).toBe('audience.who')
    expect(writeDecision(cas, { settles: ['audience.who'], text: 'City cyclists in Ghent aged 25 to 55.' }).id).toBe('D1')
    expect(() => writeDecision(cas, { settles: ['purpose.problem'], text: 'Not mine.' })).toThrow(/not yours/)
    expect(() => writeDecision(owner, { settles: ['audience.decide'], text: 'Not the owner\'s now.' })).toThrow(/with someone else/)
    expect(() => skipQuestion(cas, 'purpose.problem')).toThrow(Refused)
    expect(interviewState(owner).next?.sections).toEqual(['Purpose'])
    expect(interviewState(owner).progress.find(p => p.section === 'Audience')).toMatchObject({ assignee: 'Cas', settled: 1 })
  })

  it('goes back to the owner when the collaborator leaves the project', () => {
    store.assignSection(owner.projectId, 'Audience', cas.user.id)
    store.removeMember(owner.projectId, cas.user.id)
    expect(store.listAssignments(owner.projectId)).toEqual([])
  })

  it('gives a collaborator with no section nothing to answer', () => {
    expect(interviewState(cas).phase).toBe('nothing')
    expect(() => writeDecision(cas, { settles: ['purpose.problem'], text: 'x' })).toThrow(Refused)
  })
})

describe('the front matter the interview fills', () => {
  it('sets the name, and the title line with it', () => {
    setName(owner, 'Spokes')
    const text = serializeDoc(brandOf(owner).doc)
    expect(text).toContain('name: Spokes')
    expect(text).toContain('# Spokes')
    expect(checkText(text).issues).toEqual([])
  })

  it('sets colours and fonts, and refuses a palette without a background and a text colour', () => {
    expect(() => setColours(owner, [{ role: 'primary', name: 'Copper', hex: '#b5532b' }, { role: 'text', name: 'Ink', hex: '#1A1B22' }])).toThrow(/background/)
    setColours(owner, [{ role: 'background', name: 'Paper', hex: '#f5f2ea' }, { role: 'text', name: 'Ink', hex: '#1A1B22' }])
    setFonts(owner, [{ role: 'heading', family: 'Fraunces', licence: 'open', fallback: 'serif' }])
    expect(facts(brandOf(owner).doc)).toMatchObject({ colours: [{ hex: '#F5F2EA' }, { role: 'text' }], fonts: [{ family: 'Fraunces', fallback: 'serif' }] })
    expect(() => setColours(cas, [{ role: 'background', name: 'a', hex: '#FFFFFF' }, { role: 'text', name: 'b', hex: '#000000' }])).toThrow(/not yours/)
  })

  it('measures every pair and says what it may be used for', () => {
    const pairs = measureContrast([{ role: 'background', hex: '#F5F2EA' }, { role: 'text', hex: '#1A1B22' }, { role: 'highlight', hex: '#F2C94C' }])
    expect(pairs).toHaveLength(6)
    expect(pairs.find(p => p.text === 'text' && p.on === 'background')).toMatchObject({ use: 'text at any size' })
    expect(pairs.find(p => p.text === 'highlight' && p.on === 'background')?.use).toMatch(/never text/)
  })
})

describe('importing a brand book', () => {
  const own = fs.readFileSync('branding/brand.md', 'utf8')

  it('keeps the file exactly, and counts a section with decisions as answered', () => {
    expect(importBook(owner, own).issues).toEqual([])
    expect(serializeDoc(brandOf(owner).doc)).toBe(own)
    expect(store.getBrand(owner.projectId)!.nextDecision).toBe(38)
    expect(interviewState(owner).progress.find(p => p.section === 'Purpose')).toMatchObject({ open: [], settled: 2 })
    expect(interviewState(owner).phase).toBe('done')
    expect(writeDecision(owner, { settles: ['purpose.problem'], text: 'More.' }).id).toBe('D39')
  })

  it('refuses a file that fails the checks, with its lines, and changes nothing', () => {
    const before = serializeDoc(brandOf(owner).doc)
    const result = importBook(owner, own.replace('- D2 [approved]', '- D1 [approved]'))
    expect(result.issues.map(i => i.message)).toContain('decision D1 appears twice')
    expect(serializeDoc(brandOf(owner).doc)).toBe(before)
  })
})

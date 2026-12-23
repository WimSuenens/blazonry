import fs from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it } from 'vitest'
import { QUESTIONS } from '../../server/interview/bank'
import { checkText, decisionsOf, facts, removeDecision, serializeDoc } from '../../server/interview/brand'
import { Refused, brandOf, editBook, importBook, interviewState, measureContrast, setColours, setFonts, setName, skipQuestion, writeDecision } from '../../server/interview/session'
import type { Ctx } from '../../server/interview/session'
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

describe('writing decisions', () => {
  it('writes the answer under the section of its question, as a draft, and moves the interview on', () => {
    expect(interviewState(owner).next?.id).toBe('purpose.problem')
    expect(writeDecision(owner, { question: 'purpose.problem', text: 'It repairs bicycles that can still be saved.' })).toEqual({ id: 'D1', status: 'draft' })
    expect(interviewState(owner).next?.id).toBe('purpose.refuse')
    const text = serializeDoc(brandOf(owner).doc)
    expect(text).toContain('## Purpose\n- D1 [draft] It repairs bicycles that can still be saved.')
    expect(checkText(text).issues).toEqual([])
    expect(facts(brandOf(owner).doc).status).toBe('draft')
  })

  it('refuses a question that does not exist and an answer that would break the file', () => {
    expect(() => writeDecision(owner, { question: 'nope', text: 'x' })).toThrow(Refused)
    expect(() => writeDecision(owner, { question: 'purpose.problem', text: '# A heading' })).toThrow(Refused)
    expect(() => writeDecision(owner, { question: 'purpose.problem', text: '   ' })).toThrow(Refused)
    expect(decisionsOf(brandOf(owner).doc)).toEqual([])
    expect(store.listQuestionStates(owner.projectId)).toEqual([])
  })

  it('never reuses a number, even after a decision is removed', () => {
    writeDecision(owner, { question: 'purpose.problem', text: 'One.' })
    writeDecision(owner, { question: 'purpose.refuse', text: 'Two.' })
    editBook(owner, doc => removeDecision(doc, 2))
    expect(writeDecision(owner, { question: 'purpose.number', text: 'Three.' }).id).toBe('D3')
  })
})

describe('skipping', () => {
  it('writes nothing, moves on, and brings the question back after the others', () => {
    skipQuestion(owner, 'purpose.problem')
    expect(decisionsOf(brandOf(owner).doc)).toEqual([])
    const state = interviewState(owner)
    expect(state.next?.id).toBe('purpose.refuse')
    expect(state.progress[0]).toMatchObject({ section: 'Purpose', skipped: 1, answered: 0, open: 2 })

    for (const q of QUESTIONS.filter(q => q.id !== 'purpose.problem')) writeDecision(owner, { question: q.id, text: `Answer to ${q.id}.` })
    const back = interviewState(owner)
    expect(back.phase).toBe('revisit')
    expect(back.next).toMatchObject({ id: 'purpose.problem', revisit: true })
    writeDecision(owner, { question: 'purpose.problem', text: 'Now answered.' })
    expect(interviewState(owner).phase).toBe('done')
  })

  it('does not undo an answer', () => {
    writeDecision(owner, { question: 'purpose.problem', text: 'Answered.' })
    skipQuestion(owner, 'purpose.problem')
    expect(store.listQuestionStates(owner.projectId)[0]).toMatchObject({ questionId: 'purpose.problem', state: 'answered' })
  })
})

describe('handing a section to a collaborator', () => {
  it('lets the collaborator answer that section only, and the owner everything else', () => {
    store.assignSection(owner.projectId, 'Audience', cas.user.id)
    expect(interviewState(cas).next?.id).toBe('audience.who')
    expect(writeDecision(cas, { question: 'audience.who', text: 'City cyclists in Ghent aged 25 to 55.' }).id).toBe('D1')
    expect(() => writeDecision(cas, { question: 'purpose.problem', text: 'Not mine.' })).toThrow(/not yours/)
    expect(() => writeDecision(owner, { question: 'audience.decide', text: 'Not the owner\'s now.' })).toThrow(/with someone else/)
    expect(() => skipQuestion(cas, 'purpose.problem')).toThrow(Refused)
    expect(interviewState(owner).next?.section).toBe('Purpose')
    expect(interviewState(owner).progress.find(p => p.section === 'Audience')).toMatchObject({ assignee: 'Cas', answered: 1 })
  })

  it('goes back to the owner when the collaborator leaves the project', () => {
    store.assignSection(owner.projectId, 'Audience', cas.user.id)
    store.removeMember(owner.projectId, cas.user.id)
    expect(store.listAssignments(owner.projectId)).toEqual([])
  })

  it('gives a collaborator with no section nothing to answer', () => {
    expect(interviewState(cas).phase).toBe('nothing')
    expect(() => writeDecision(cas, { question: 'purpose.problem', text: 'x' })).toThrow(Refused)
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
    expect(interviewState(owner).progress.find(p => p.section === 'Purpose')).toMatchObject({ answered: 3 })
    expect(interviewState(owner).phase).toBe('done')
    expect(writeDecision(owner, { question: 'purpose.problem', text: 'More.' }).id).toBe('D39')
  })

  it('refuses a file that fails the checks, with its lines, and changes nothing', () => {
    const before = serializeDoc(brandOf(owner).doc)
    const result = importBook(owner, own.replace('- D2 [approved]', '- D1 [approved]'))
    expect(result.issues.map(i => i.message)).toContain('decision D1 appears twice')
    expect(serializeDoc(brandOf(owner).doc)).toBe(before)
  })
})

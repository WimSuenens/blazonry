import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it } from 'vitest'
import { addComment, closeComment, commentsOf, countOf, editComment, mustBeTakeable, removeComment, replyTo } from '../../server/comments/comments'
import type { Comments, Thread } from '../../server/comments/comments'
import { serializeDoc } from '../../server/interview/brand'
import { brandOf, changeDecision, dropDecision, importBook, writeDecision } from '../../server/interview/session'
import type { Ctx } from '../../server/interview/session'
import { createStore, migrate } from '../../server/utils/store'

let owner: Ctx
let cas: Ctx
let dee: Ctx
const TEXT = 'It repairs bicycles that can still be saved.'

beforeEach(() => {
  const db = new DatabaseSync(':memory:')
  migrate(db)
  const store = createStore(db)
  const person = (name: string, role: 'owner' | 'collaborator') => store.createUser({ email: `${name}@example.org`, name, role })
  const [o, c, d] = [person('Olga', 'owner'), person('Cas', 'collaborator'), person('Dee', 'collaborator')]
  const project = store.createProject(o.id, 'Bike shop')
  for (const m of [c, d]) store.addMember(project.id, m.id)
  const ctx = { store, projectId: project.id, projectName: 'Bike shop' }
  owner = { ...ctx, user: o, kind: 'owner' }
  cas = { ...ctx, user: c, kind: 'member' }
  dee = { ...ctx, user: d, kind: 'member' }
  writeDecision(owner, { settles: ['purpose.problem'], text: TEXT })
  writeDecision(owner, { settles: ['audience.who'], text: 'Daily cyclists in Ghent.' })
})

const doc = () => brandOf(owner).doc
const see = (who: Ctx, may: 'owner' | 'member' | 'read' = who.kind): Comments => commentsOf({ ...who, ownerId: owner.user.id, doc: doc(), viewer: { id: who.user.id, may } })
const first = (who: Ctx, may?: 'owner' | 'member' | 'read'): Thread => see(who, may).decisions[1]![0]!
const say = (who: Ctx, text = 'Why only bicycles?', kind: 'comment' | 'proposal' = 'comment') => addComment(who, doc(), { decision: 1, kind, text, seen: TEXT })

describe('comments on a decision', () => {
  it('are read by everybody in the project, with the name and who wrote them', () => {
    say(cas)
    replyTo(owner, doc(), first(owner).id, 'We start small.')
    for (const who of [owner, cas, dee]) {
      expect(first(who)).toMatchObject({ text: 'Why only bicycles?', author: 'Cas', owner: false, mine: who === cas, earlierText: null, closed: null, replies: [{ text: 'We start small.', author: 'Olga', owner: true }] })
    }
    expect(first(dee, 'read').can).toEqual({ edit: false, remove: false, close: false, reply: false, take: false })
    expect(see(owner).decisions[2]).toBeUndefined()
  })

  it('are written about the text the person read, and hold something', () => {
    expect(() => addComment(cas, doc(), { decision: 1, kind: 'comment', text: 'x', seen: 'Another text.' })).toThrow(/changed while you were writing/)
    expect(() => say(cas, '  \n ')).toThrow(/Write something/)
    expect(() => addComment(cas, doc(), { decision: 9, kind: 'comment', text: 'x', seen: '' })).toThrow('D9 does not exist.')
    // A proposal follows the rules of a decision, because it can become one.
    expect(() => say(cas, TEXT, 'proposal')).toThrow(/already has/)
    expect(() => say(cas, 'x'.repeat(601), 'proposal')).toThrow(/at most 600/)
    say(cas, 'It repairs\nevery bicycle.', 'proposal')
    expect(first(cas).text).toBe('It repairs every bicycle.')
    expect(() => addComment(cas, doc(), { decision: null, kind: 'proposal', text: 'x' })).toThrow(/at a decision/)
    addComment(cas, doc(), { decision: null, kind: 'comment', text: 'Nothing about our tone yet.' })
    expect(see(cas).book).toMatchObject([{ text: 'Nothing about our tone yet.', decision: null }])
  })

  it('are changed by their author until somebody answers, also an answer itself', () => {
    const id = say(cas)
    expect(() => editComment(dee, doc(), id, 'x')).toThrow(/cannot be changed/)
    expect(() => editComment(owner, doc(), id, 'x')).toThrow(/cannot be changed/)
    editComment(cas, doc(), id, 'Why not scooters?')
    expect(first(cas)).toMatchObject({ text: 'Why not scooters?', edited: true })
    const answer = replyTo(owner, doc(), id, 'Later.')
    expect(() => editComment(cas, doc(), id, 'x')).toThrow(/cannot be changed/)
    editComment(owner, doc(), answer, 'Perhaps later.')
    replyTo(cas, doc(), id, 'Good.')
    expect(() => editComment(owner, doc(), answer, 'x')).toThrow(/cannot be changed/)
    expect(first(cas).replies.map(r => [r.text, r.edited])).toEqual([['Perhaps later.', true], ['Good.', false]])
  })

  it('are removed by their author or the owner, and leave the answers standing', () => {
    const id = say(cas)
    const answer = replyTo(dee, doc(), id, 'I wonder too.')
    expect(() => removeComment(dee, doc(), id)).toThrow(/not yours/)
    expect(() => removeComment(cas, doc(), answer)).toThrow(/not yours/)
    removeComment(cas, doc(), id)
    expect(first(owner)).toMatchObject({ deleted: true, text: '', replies: [{ text: 'I wonder too.' }] })
    expect(JSON.stringify(owner.store.listComments(owner.projectId))).not.toContain('only bicycles')
    removeComment(owner, doc(), answer)
    expect(see(owner).decisions).toEqual({})
    expect(() => removeComment(owner, doc(), id)).toThrow(/does not exist/)
  })

  it('are closed by the owner or their author, stay readable, and open again', () => {
    const id = say(cas)
    expect(() => closeComment(dee, doc(), id, true)).toThrow(/not yours/)
    closeComment(cas, doc(), id, true)
    expect(first(dee)).toMatchObject({ closed: 'closed', can: { reply: false } })
    expect(() => replyTo(dee, doc(), id, 'x')).toThrow(/closed/)
    expect(() => editComment(cas, doc(), id, 'x')).toThrow(/cannot be changed/)
    closeComment(owner, doc(), id, false)
    expect(first(dee)).toMatchObject({ closed: null, can: { reply: true } })
  })

  it('can only be taken over as a proposal, by the owner, at its own decision', () => {
    const comment = say(cas)
    const id = say(cas, 'It repairs every bicycle.', 'proposal')
    expect(() => mustBeTakeable(owner, doc(), id, 1)).not.toThrow()
    expect(() => mustBeTakeable(owner, doc(), id, 2)).toThrow(/taken over/)
    expect(() => mustBeTakeable(owner, doc(), comment, 1)).toThrow(/taken over/)
    expect(() => mustBeTakeable(cas, doc(), id, 1)).toThrow(/taken over/)
    closeComment(owner, doc(), id, true)
    expect(() => mustBeTakeable(owner, doc(), id, 1)).toThrow(/taken over/)
  })

  it('stop at a fixed number for a project', () => {
    const { store } = cas
    const full = { ...cas, store: { ...store, countComments: () => 1000 } } as Ctx
    expect(() => say(full)).toThrow(/at most 1000 comments/)
  })
})

describe('comments and a book that changes', () => {
  it('say which text they were written about', () => {
    const id = say(cas)
    changeDecision(owner, 1, 'It repairs every bicycle.')
    expect(first(cas)).toMatchObject({ id, earlierText: TEXT })
    // Rewritten with the new text in front of them.
    editComment(cas, doc(), id, 'Every bicycle?')
    expect(first(cas).earlierText).toBeNull()
  })

  it('go to the decisions that were taken out, and never to another one with that number', () => {
    const id = say(cas)
    replyTo(dee, doc(), id, 'I wonder too.')
    const file = serializeDoc(doc())
    dropDecision(owner, 1)
    expect(see(cas)).toMatchObject({ decisions: {}, gone: [{ id, decision: 1, earlierText: TEXT, can: { edit: false, take: false, reply: true }, replies: [{ text: 'I wonder too.' }] }] })
    expect(importBook(owner, file).issues).toEqual([])
    expect(see(cas).decisions).toEqual({})
    expect(see(cas).gone).toHaveLength(1)
  })

  it('stay at a decision that an imported book holds word for word, and only there', () => {
    say(cas)
    addComment(cas, doc(), { decision: 2, kind: 'comment', text: 'Only Ghent?', seen: 'Daily cyclists in Ghent.' })
    addComment(cas, doc(), { decision: null, kind: 'comment', text: 'Nothing about our tone yet.' })
    expect(importBook(owner, serializeDoc(doc()).replace('Daily cyclists in Ghent.', 'Everybody in Bruges.')).issues).toEqual([])
    const now = see(cas)
    expect(Object.keys(now.decisions)).toEqual(['1'])
    expect(now.gone).toMatchObject([{ decision: 2, text: 'Only Ghent?', earlierText: 'Daily cyclists in Ghent.' }])
    expect(now.book).toHaveLength(1)
  })

  it('outlive the membership of their author', () => {
    say(cas)
    owner.store.removeMember(owner.projectId, cas.user.id)
    expect(first(owner)).toMatchObject({ author: 'Cas', text: 'Why only bicycles?' })
  })
})

describe('what somebody has not seen yet', () => {
  const count = (who: Ctx) => countOf(who.store, who.projectId, who.user.id)
  const visit = (who: Ctx) => who.store.seeComments(who.projectId, who.user.id, see(who).latest!)
  const tick = () => new Promise(resolve => setTimeout(resolve, 3))

  it('is what others wrote since the last visit, and each person has their own', async () => {
    expect(count(owner)).toEqual({ open: 0, unseen: 0 })
    expect(see(owner).latest).toBeNull()
    say(cas)
    expect([owner, cas, dee].map(count)).toEqual([{ open: 1, unseen: 1 }, { open: 1, unseen: 0 }, { open: 1, unseen: 1 }])
    expect(first(owner).unseen).toBe(true)
    visit(owner)
    expect([owner, dee].map(w => count(w).unseen)).toEqual([0, 1])
    expect(first(owner).unseen).toBe(false)
    await tick()
    replyTo(owner, doc(), first(owner).id, 'We start small.')
    expect([owner, cas, dee].map(w => count(w).unseen)).toEqual([0, 1, 2])
    expect(first(cas)).toMatchObject({ unseen: false, replies: [{ unseen: true }] })
  })

  it('counts a closed comment as new but not as open, and a removed one as neither', () => {
    say(cas)
    closeComment(cas, doc(), first(cas).id, true)
    expect(count(owner)).toEqual({ open: 0, unseen: 1 })
    removeComment(cas, doc(), first(cas).id)
    expect(count(owner)).toEqual({ open: 0, unseen: 0 })
  })

  it('never goes back to an earlier moment, nor past the present', async () => {
    say(cas)
    owner.store.seeComments(owner.projectId, owner.user.id, '2999-01-01T00:00:00.000Z')
    await tick()
    say(cas, 'And tyres?')
    expect(count(owner).unseen).toBe(1)
    visit(owner)
    owner.store.seeComments(owner.projectId, owner.user.id, '2000-01-01T00:00:00.000Z')
    expect(count(owner).unseen).toBe(0)
  })
})

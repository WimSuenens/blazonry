import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it } from 'vitest'
import { approveDecisions, checkText, decisionsOf, facts, serializeDoc } from '../../server/interview/brand'
import { atMost, heldBy, itemsOf, settleBook } from '../../server/interview/check-book'
import { checkWholeBook, contradictionPrompt } from '../../server/interview/contradict'
import type { Item, Judge } from '../../server/interview/contradict'
import { brandOf, editBook, writeDecision } from '../../server/interview/session'
import type { Ctx } from '../../server/interview/session'
import { createStore, migrate } from '../../server/utils/store'

const items: Item[] = [
  { id: 'D1', section: 'Purpose', text: 'Nobody works on Sunday.' },
  { id: 'D2', section: 'Logo', text: 'A sawn log with three growth rings.' },
  { id: 'D3', section: 'Imagery', text: 'Photos of the yard. Never an illustration of wood.' },
  { id: 'D4', section: 'Core message', text: 'Core line: "Here every day!"' }
]
const nothing = '{"found":[]}'
const clash = (ids: string[], quotes: Record<string, string>, text: string) => JSON.stringify({ found: [{ ids, verdict: 'conflict', quotes, why: 'D1 and D4 cannot both hold.', options: [{ keep: ids[0], changes: [{ id: ids[1], text }] }] }] })
const check = (judge: Judge, held?: (texts: string[]) => boolean, all = items) => checkWholeBook({ items: all, palette: [], language: 'en', held }, judge)

describe('a whole book compared with itself', () => {
  it('reads each decision against the ones after it, and every pair once', async () => {
    const asked: string[] = []
    const result = await check(async (input) => {
      asked.push(`${input.strict ? 'strict ' : input.wide ? 'wide ' : ''}${input.subjects.map(s => s.id)} | ${input.others.map(o => o.id)}`)
      return input.strict ? '{"why":"The logo draws wood.","clash":false}' : nothing
    })
    expect(asked).toEqual(['D1 | D2,D3,D4', 'D2 | D3,D4', 'D3 | D4', 'D4 | ', 'wide D1,D2,D3,D4 | ', 'strict D2,D3 | '])
    expect(result).toEqual({ conflicts: [], complete: true, more: false })
  })
  it('keeps a finding between two decisions of the book, with a way out that names no number', async () => {
    const say = (text: string) => check(async input => (input.subjects[0]!.id === 'D1' && !input.wide && !input.solve ? clash(['D1', 'D4'], { D1: 'on Sunday', D4: 'every day' }, text) : input.strict ? '{"why":"No.","clash":false}' : nothing))
    expect((await say('Core line: "Here six days a week."')).conflicts).toMatchObject([{ ids: ['D1', 'D4'], options: [{ keep: 'D1' }] }])
    expect((await say('Core line: "Here as D1 says."')).conflicts).toMatchObject([{ ids: ['D1', 'D4'], options: [] }])
  })
  it('does not come back to what the owner said can stand together, and says when there is more', async () => {
    const yes: Judge = async input => (input.strict ? '{"why":"The logo draws wood.","clash":true}' : nothing)
    expect((await check(yes)).conflicts.map(c => c.ids)).toEqual([['D2', 'D3']])
    expect((await check(yes, texts => texts.includes(items[1]!.text))).conflicts).toEqual([])
    const many = Array.from({ length: 8 }, (_, i): Item => ({ id: `D${i + 1}`, section: 'Core message', text: `Line ${i + 1}: "Buy now!"` }))
    const result = await check(async () => nothing, undefined, [...many, { id: 'D9', section: 'Rules', text: 'No exclamation marks.' }])
    expect([result.conflicts.length, result.more]).toEqual([6, true])
  })
  it('asks about a whole book without calling its decisions new', () => {
    const wide = contradictionPrompt({ subjects: items, others: [], language: 'en', wide: true })
    expect(wide).toMatch(/To check:\nD1/)
    expect(wide).not.toMatch(/New:|at least one of them new/)
  })
  it('asks a few at a time', async () => {
    let now = 0
    let most = 0
    const judge = atMost(2, async () => {
      most = Math.max(most, ++now)
      await new Promise(resolve => setTimeout(resolve, 2))
      now--
      if (most > 2) throw new Error('too many')
      return nothing
    })
    await Promise.all(Array.from({ length: 7 }, () => judge({ subjects: [], others: [], language: 'en', wide: false })))
    expect(most).toBe(2)
  })
})

describe('what the owner chose', () => {
  let ctx: Ctx
  beforeEach(() => {
    const db = new DatabaseSync(':memory:')
    migrate(db)
    const store = createStore(db)
    const user = store.createUser({ email: 'o@example.org', name: 'Olga', role: 'owner' })
    ctx = { store, projectId: store.createProject(user.id, 'Bike shop').id, projectName: 'Bike shop', user, kind: 'owner' }
    writeDecision(ctx, { settles: ['purpose.problem'], text: 'Nobody works on Sunday.', approved: true })
    writeDecision(ctx, { settles: ['purpose.values'], text: 'We rest.', restsOn: [1] })
  })
  const book = () => decisionsOf(brandOf(ctx).doc).map(d => [d.n, d.status, d.text])
  const change = (n: number, was: string, text: string) => ({ n, was, text, why: 'It could not both be true.' })

  it('is written: an approved line stays approved, a draft stays a draft, and what rests on it is marked', () => {
    expect(settleBook(ctx, [change(1, 'Nobody works on Sunday.', 'One of us works on Sunday.')], [])).toBe(true)
    expect(book()).toEqual([[1, 'approved', 'One of us works on Sunday.'], [2, 'draft', 'We rest.']])
    expect(ctx.store.listReviews(ctx.projectId)).toEqual([{ decision: 2, because: 1, why: '' }])
    expect(settleBook(ctx, [change(2, 'We rest.', 'We rest on Monday.')], [])).toBe(true)
    expect(book()[1]).toEqual([2, 'draft', 'We rest on Monday.'])
  })
  it('is refused whole when a line changed in the meantime, or a text cannot stand in the book', () => {
    expect(settleBook(ctx, [change(1, 'Nobody works on Sunday.', 'Open.'), change(2, 'Another text.', 'Shut.')], [['a', 'b']])).toBe(false)
    expect(() => settleBook(ctx, [change(1, 'Nobody works on Sunday.', 'Open.'), change(2, 'We rest.', 'We rest [when].')], [['a', 'b']])).toThrow()
    expect(book().map(d => d[2])).toEqual(['Nobody works on Sunday.', 'We rest.'])
    expect(heldBy(ctx)(['a', 'b'])).toBe(false)
  })
  it('remembers what can stand together, in any order, until a text changes', () => {
    settleBook(ctx, [], [['Nobody works on Sunday.', 'We rest.']])
    expect(heldBy(ctx)(['We rest.', 'Nobody  works on Sunday.'])).toBe(true)
    expect(heldBy(ctx)(['We rest.', 'Nobody works on Monday.'])).toBe(false)
  })
  it('gives a released book a new version with the reason', () => {
    editBook(ctx, (doc) => {
      for (const s of doc.sections) if (s.heading !== 'Changes' && !s.lines.some(l => 'd' in l)) s.lines.unshift({ d: 10 + doc.sections.indexOf(s), s: 'draft', t: `About ${s.heading}.` })
      approveDecisions(doc, 'all')
    })
    expect(facts(brandOf(ctx).doc).status).toBe('approved')
    settleBook(ctx, [change(1, 'Nobody works on Sunday.', 'One of us works on Sunday.')], [])
    const text = serializeDoc(brandOf(ctx).doc)
    expect(text).toMatch(/- v2 \(.+\): D1 changed: It could not both be true\./)
    expect(facts(brandOf(ctx).doc).status).toBe('approved')
    expect(checkText(text).issues).toEqual([])
  })
  it('the items know what is said and what a field of the book follows', () => {
    expect(itemsOf(ctx, brandOf(ctx).doc)).toMatchObject([{ id: 'D1', said: true, locked: false }, { id: 'D2', said: false }])
  })
})

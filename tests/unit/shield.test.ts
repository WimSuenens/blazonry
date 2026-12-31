import { describe, expect, it } from 'vitest'
import { skeleton } from '../../server/interview/brand'
import type { Doc } from '../../server/interview/brand'
import { shield } from '../../server/interview/shield'

const book = (sections: Record<string, string[]>): Doc => {
  const doc = skeleton('Spokes', 'en')
  let n = 0
  for (const [heading, statuses] of Object.entries(sections)) doc.sections.find(s => s.heading === heading)!.lines.push(...statuses.map(s => ({ d: ++n, s: s as 'draft', t: 'A line.' })))
  return doc
}
const field = (s: ReturnType<typeof shield>, section: string) => s.fields.find(f => f.section === section)

describe('the shield of a brand', () => {
  it('has eleven fields, all empty for a new book, and no colours of its own', () => {
    const s = shield(book({}), [])
    expect(s.fields).toHaveLength(11)
    expect(s.fields.every(f => f.status === 'empty')).toBe(true)
    expect(s.palette).toBeNull()
  })

  it('fills a field only when every decision in it is approved', () => {
    const s = shield(book({ Purpose: ['approved', 'draft'], Audience: ['approved', 'approved'] }), [{ section: 'Purpose', open: [], skipped: [], settled: 3 }, { section: 'Audience', open: [], skipped: [], settled: 4 }])
    expect(field(s, 'Purpose')).toMatchObject({ status: 'draft', share: 1 })
    expect(field(s, 'Audience')).toMatchObject({ status: 'approved' })
  })

  it('keeps a half-answered section a draft, as light as it is unfinished', () => {
    expect(field(shield(book({ Purpose: ['approved'] }), [{ section: 'Purpose', open: ['a', 'b', 'c'], skipped: [], settled: 1 }]), 'Purpose')).toEqual({ section: 'Purpose', status: 'draft', share: 0.25 })
  })
})

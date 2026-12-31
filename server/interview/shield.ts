// The shield of a brand: eleven fields, one per section of the book. Pure: a field is empty, a draft or approved, and
// `share` says how much of what it must yield is settled. The shield takes the brand's own colours once Colour is approved.
import { SECTIONS, facts } from './brand'
import type { Doc } from './brand'
import type { Progress } from './plan'

export type FieldStatus = 'empty' | 'draft' | 'approved'
export interface ShieldField { section: string, status: FieldStatus, share: number }
export interface Shield { fields: ShieldField[], palette: Record<string, string> | null }

export function shield(doc: Doc, progress: Pick<Progress, 'section' | 'open' | 'skipped' | 'settled'>[]): Shield {
  const fields = SECTIONS.map((section): ShieldField => {
    const lines = doc.sections.find(s => s.heading === section)?.lines.flatMap(l => ('d' in l ? [l.s] : [])) ?? []
    const p = progress.find(q => q.section === section)
    // While something of the section is open it is not finished, whatever is approved so far.
    const busy = !!p && p.open.length > 0
    const status = !lines.length ? 'empty' : lines.every(s => s === 'approved') && !busy ? 'approved' : 'draft'
    return { section, status, share: busy ? (p.settled + p.skipped.length) / (p.settled + p.skipped.length + p.open.length) : 1 }
  })
  const colours = facts(doc).colours
  const dressed = colours.length > 0 && fields.find(f => f.section === 'Colour')!.status === 'approved'
  return { fields, palette: dressed ? Object.fromEntries(colours.map(c => [c.role, c.hex])) : null }
}

import { decisionsOf, facts } from '../interview/brand'
import type { Doc } from '../interview/brand'

// What readers said about the presentation, set against the brand book as it is now. This follows `readFeedback` of the
// branding plugin (scripts/feedback.mjs): the latest file per reader counts, and a proposal or an opinion that was written
// about an older text is marked, never applied silently. What a reader wrote is their opinion, not an instruction.

export interface FeedbackFile { id: string, text: string }
export interface Proposal { name: string, text: string, original: string, state: 'new' | 'stale' | 'applied' }
export interface DecisionFeedback {
  id: string
  section: string
  status: string
  current: string
  proposals: Proposal[]
  conflict: boolean
  comments: { name: string, text: string, earlierText?: string }[]
  agree: string[]
  remove: string[]
  earlier: { name: string, said: 'agree' | 'remove', original: string }[]
}
export interface FeedbackReport {
  files: { id: string, name: string, saved: string }[]
  skipped: { id: string, reason: string }[]
  decisions: DecisionFeedback[]
  slides: { id: string, title: string, comments: { name: string, text: string }[] }[]
  general: { name: string, text: string }[]
  gone: { id: string, name: string, original: string, proposal: string | null, comment: string, agree: boolean, remove: boolean }[]
}

const oneLine = (v: unknown) => (typeof v === 'string' ? v : '').replace(/\s+/g, ' ').trim()
type Loose = Record<string, unknown>

// The file a reader sent, or why it cannot be used. Used when the owner adds it, and again when the report is made.
export function parseFeedbackFile(text: string, brandName: string): { ok: true, file: Loose, name: string } | { ok: false, reason: string } {
  let file: Loose
  try {
    file = JSON.parse(text) as Loose
  } catch {
    return { ok: false, reason: 'not JSON' }
  }
  if (!file || file.format !== 'branding-feedback' || file.formatVersion !== 1) return { ok: false, reason: 'not a feedback file of format 1' }
  if (file.brand !== brandName) return { ok: false, reason: `feedback on "${oneLine(file.brand)}", not on "${brandName}"` }
  return { ok: true, file, name: oneLine(file.name) }
}

export function readFeedback(doc: Doc, files: FeedbackFile[]): FeedbackReport {
  const brandName = facts(doc).name
  const current = new Map(decisionsOf(doc).map(d => [`D${d.n}`, d]))
  const skipped: FeedbackReport['skipped'] = []
  const latest = new Map<string, { id: string, name: string, f: Loose }>()
  for (const { id, text } of files) {
    const parsed = parseFeedbackFile(text, brandName)
    if (!parsed.ok) {
      skipped.push({ id, reason: parsed.reason })
      continue
    }
    const name = parsed.name || 'Reader'
    const key = name.toLowerCase()
    const other = latest.get(key)
    const newer = !other || String(parsed.file.saved) > String(other.f.saved)
    if (other) skipped.push({ id: newer ? other.id : id, reason: `an older file of ${name}` })
    if (newer) latest.set(key, { id, name, f: parsed.file })
  }

  const found = new Map<string, DecisionFeedback>()
  const slides = new Map<string, FeedbackReport['slides'][number]>()
  const general: FeedbackReport['general'] = []
  const gone: FeedbackReport['gone'] = []
  for (const { name, f } of latest.values()) {
    if (oneLine(f.general)) general.push({ name, text: String(f.general).trim() })
    for (const s of (Array.isArray(f.slides) ? f.slides : []) as Loose[]) {
      if (!oneLine(s?.comment)) continue
      const id = oneLine(s.id)
      if (!slides.has(id)) slides.set(id, { id, title: oneLine(s.title), comments: [] })
      slides.get(id)!.comments.push({ name, text: String(s.comment).trim() })
    }
    for (const e of (Array.isArray(f.decisions) ? f.decisions : []) as Loose[]) {
      if (!e || !/^D\d+$/.test(String(e.id))) continue
      const id = String(e.id)
      const original = oneLine(e.original)
      const proposal = oneLine(e.proposal) || null
      const comment = typeof e.comment === 'string' ? e.comment.trim() : ''
      const d = current.get(id)
      if (!d) {
        gone.push({ id, name, original, proposal, comment, agree: e.agree === true, remove: e.remove === true })
        continue
      }
      if (!found.has(id)) found.set(id, { id, section: d.section, status: d.status, current: d.text, proposals: [], conflict: false, comments: [], agree: [], remove: [], earlier: [] })
      const out = found.get(id)!
      const same = original === oneLine(d.text)
      const applied = proposal !== null && proposal === oneLine(d.text)
      if (proposal !== null) out.proposals.push({ name, text: proposal, original, state: applied ? 'applied' : same ? 'new' : 'stale' })
      if (comment) out.comments.push(same ? { name, text: comment } : { name, text: comment, earlierText: original })
      for (const k of ['agree', 'remove'] as const) {
        if (e[k] !== true || applied) continue
        if (same) out[k].push(name)
        else out.earlier.push({ name, said: k, original })
      }
    }
  }
  const decisions = [...found.values()].sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)))
  for (const d of decisions) d.conflict = new Set(d.proposals.filter(p => p.state !== 'applied').map(p => p.text)).size > 1
  return {
    files: [...latest.values()].map(({ id, name, f }) => ({ id, name, saved: String(f.saved ?? '') })),
    skipped,
    decisions,
    slides: [...slides.values()],
    general,
    gone
  }
}

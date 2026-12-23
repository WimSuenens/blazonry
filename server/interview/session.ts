// What the interviewer and the routes do to a project's brand book. One place, so a decision is written, a question
// is skipped and a section is handed over by the same rules whoever asks: the owner in the browser, a collaborator,
// or an agent calling a tool. It talks to the store and to nothing else.
import { contrastRatio, shownRatio } from '../../app/utils/contrast'
import type { Store } from '../utils/store'
import { basisOf, compileContext } from '../context/compile'
import { QUESTIONS, SECTION_ORDER, questionById } from './bank'
import type { Question } from './bank'
import { addDecision, checkText, decisionsOf, facts, highestNumber, parseDoc, serializeDoc, setList, setScalar, skeleton, syncStatus } from './brand'
import type { Colour, Doc, Font } from './brand'
import { mineSections, plan } from './plan'
import type { Viewer } from './plan'

export class Refused extends Error {}

export interface Ctx { store: Store, projectId: string, projectName: string, user: { id: string, name?: string }, kind: Viewer['kind'] }
const viewer = (ctx: Ctx): Viewer => ({ userId: ctx.user.id, kind: ctx.kind })

// The brand book of a project; a project that has none yet gets an empty one, in English until the owner imports another.
export function brandOf(ctx: Pick<Ctx, 'store' | 'projectId' | 'projectName'>, language = 'en') {
  const found = ctx.store.getBrand(ctx.projectId)
  if (found) return found
  const doc = skeleton(ctx.projectName, language)
  ctx.store.saveBrand(ctx.projectId, doc, 0)
  return { doc, nextDecision: 0, updatedAt: '' }
}

// A change to the book is kept only when the whole book still passes the checks of the format.
function commit(ctx: Ctx, doc: Doc, nextDecision: number) {
  syncStatus(doc)
  const { issues } = checkText(serializeDoc(doc))
  if (issues.length) throw new Refused(`That would break the brand book: ${issues.map(i => i.message).join('; ')}`)
  ctx.store.saveBrand(ctx.projectId, doc, nextDecision)
}

function mustHold(ctx: Ctx, question: Question) {
  const assignments = ctx.store.listAssignments(ctx.projectId)
  if (mineSections(viewer(ctx), assignments).has(question.section)) return
  const holder = assignments.find(a => a.section === question.section)
  throw new Refused(holder ? `The section "${question.section}" is with someone else. Do not ask it.` : `The section "${question.section}" is not yours to answer.`)
}

export function interviewState(ctx: Ctx) {
  const { doc } = brandOf(ctx)
  const assignments = ctx.store.listAssignments(ctx.projectId)
  const p = plan({ states: ctx.store.listQuestionStates(ctx.projectId), assignments, viewer: viewer(ctx) })
  const brand = facts(doc)
  const names = new Map(ctx.store.listMembers(ctx.projectId).map(m => [m.id, m.name]))
  const decisions = decisionsOf(doc)
  const sources = ctx.store.listContext(ctx.projectId)
  const basis = basisOf({ sources: sources.length }, decisions.length)
  return {
    phase: p.phase,
    brand: { name: brand.name, language: brand.language, status: brand.status },
    next: p.next ? { id: p.next.id, section: p.next.section, title: p.next.title, ask: p.next.ask, why: p.next.why, example: basis === 'none' ? undefined : p.next.example, writes: p.next.writes, revisit: p.phase === 'revisit', basis, earlier: decisions.map(d => ({ id: `D${d.n}`, section: d.section, text: d.text })) } : undefined,
    context: { sources: sources.length, text: compileContext(sources) },
    waiting: p.waiting,
    mine: p.mine,
    progress: p.progress.map(s => ({ ...s, assignee: s.assignee ? (names.get(s.assignee) ?? 'someone') : null, assigneeId: s.assignee }))
  }
}

export function writeDecision(ctx: Ctx, input: { question: string, text: string }) {
  const question = questionById(input.question)
  if (!question) throw new Refused(`There is no question "${input.question}".`)
  mustHold(ctx, question)
  return ctx.store.transaction(() => {
    const brand = brandOf(ctx)
    const number = Math.max(brand.nextDecision, highestNumber(brand.doc)) + 1
    try {
      addDecision(brand.doc, question.section, input.text, number)
    } catch (error) {
      throw new Refused((error as Error).message)
    }
    commit(ctx, brand.doc, number)
    ctx.store.setQuestionState(ctx.projectId, question.id, 'answered', ctx.user.id)
    return { id: `D${number}`, status: 'draft' as const }
  })
}

// Skipping puts the question aside: no decision is written, the interview moves on, and the question comes back
// after the others. Skipping a skipped question again sends it to the back of the line.
export function skipQuestion(ctx: Ctx, questionId: string) {
  const question = questionById(questionId)
  if (!question) throw new Refused(`There is no question "${questionId}".`)
  mustHold(ctx, question)
  if (ctx.store.listQuestionStates(ctx.projectId).some(s => s.questionId === questionId && s.state === 'answered')) return
  ctx.store.setQuestionState(ctx.projectId, questionId, 'skipped', ctx.user.id)
}

function mustTouch(ctx: Ctx, section: string) {
  if (!mineSections(viewer(ctx), ctx.store.listAssignments(ctx.projectId)).has(section)) throw new Refused(`The section "${section}" is not yours to change.`)
}

export function setName(ctx: Ctx, name: string) {
  mustTouch(ctx, 'Naming')
  const brand = brandOf(ctx)
  const old = facts(brand.doc).name
  setScalar(brand.doc, 'name', name.trim())
  const title = brand.doc.preamble.findIndex(l => l === `# ${old}`)
  if (title >= 0) brand.doc.preamble[title] = `# ${name.trim()}`
  commit(ctx, brand.doc, brand.nextDecision)
}

export function setColours(ctx: Ctx, colours: Colour[]) {
  mustTouch(ctx, 'Colour')
  const brand = brandOf(ctx)
  setList(brand.doc, 'colours', colours.map(c => ({ role: c.role, name: c.name, hex: c.hex.toUpperCase() })))
  commit(ctx, brand.doc, brand.nextDecision)
}

export function setFonts(ctx: Ctx, fonts: Font[]) {
  mustTouch(ctx, 'Type')
  const brand = brandOf(ctx)
  setList(brand.doc, 'fonts', fonts.map(f => ({ role: f.role, family: f.family, licence: f.licence, file: f.file, fallback: f.fallback })))
  commit(ctx, brand.doc, brand.nextDecision)
}

// Every pair of the palette with its ratio and what it may be used for, before any Colour decision is written.
export function measureContrast(colours: { role: string, hex: string }[]) {
  const pairs: { text: string, on: string, ratio: string, use: string }[] = []
  for (const a of colours) {
    for (const b of colours) {
      if (a.role === b.role) continue
      const ratio = contrastRatio(a.hex, b.hex)
      pairs.push({ text: a.role, on: b.role, ratio: shownRatio(ratio), use: ratio >= 4.5 ? 'text at any size' : ratio >= 3 ? 'large text (24 px or more) and interface parts only' : 'never text, decoration only' })
    }
  }
  return pairs
}

// The owner's brand book page: edit or remove a draft decision.
export function editBook(ctx: Ctx, change: (doc: Doc) => void) {
  return ctx.store.transaction(() => {
    const brand = brandOf(ctx)
    change(brand.doc)
    commit(ctx, brand.doc, Math.max(brand.nextDecision, highestNumber(brand.doc)))
  })
}

// Replace the book with an imported one. The numbers already given stay taken, and the progress follows the text: a
// question is answered when its section holds a decision, which is all a file can tell us.
export function importBook(ctx: Ctx, text: string): { issues: { line: number, message: string }[], warnings: { line: number, message: string }[] } {
  const checked = checkText(text)
  if (checked.issues.length) return { issues: checked.issues, warnings: checked.warnings }
  ctx.store.transaction(() => {
    const before = ctx.store.getBrand(ctx.projectId)
    const { doc } = parseDoc(text)
    const next = Math.max(before?.nextDecision ?? 0, highestNumber(doc))
    ctx.store.saveBrand(ctx.projectId, doc, next)
    const filled = new Set(doc.sections.filter(s => s.lines.some(l => 'd' in l)).map(s => s.heading))
    const known = QUESTIONS.map(item => item.id)
    ctx.store.clearQuestionStates(ctx.projectId, known)
    for (const item of QUESTIONS) if (filled.has(item.section)) ctx.store.setQuestionState(ctx.projectId, item.id, 'answered', ctx.user.id)
  })
  return { issues: [], warnings: checked.warnings }
}

export const sectionsOf = () => SECTION_ORDER.map(s => s.section)

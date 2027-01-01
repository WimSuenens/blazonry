// What the interviewer and the routes do to a project's brand book. One place, so a decision is written, a question
// is skipped and a section is handed over by the same rules whoever asks: the owner in the browser, a collaborator,
// or an agent calling a tool. It talks to the store and to nothing else.
import { contrastRatio, shownRatio } from '../../app/utils/contrast'
import type { Store } from '../utils/store'
import { basisOf, compileContext, startGiven } from '../context/compile'
import { DIRECTIONS } from './scene'
import { NEEDS, needById } from './topics'
import type { Need } from './topics'
import { addDecision, approveDecisions, checkText, decisionsOf, editDecision, facts, highestNumber, parseDoc, removeDecision, serializeDoc, setList, setScalar, skeleton, syncStatus, translateDoc } from './brand'
import type { Colour, Doc, Font } from './brand'
import { languageChange } from './translate'
import type { Language } from './translate'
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

function mustHold(ctx: Ctx, question: Need) {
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
  const start = ctx.store.getStart(ctx.projectId)
  const told = sources.length + Number(startGiven(start))
  const basis = basisOf({ sources: told }, decisions.length)
  const direction = ctx.store.getDirection(ctx.projectId)
  const given = ctx.store.listNeedAnswers(ctx.projectId)
  const links = ctx.store.listDecisionLinks(ctx.projectId)
  // Without the example: a model copies the facts of another company from it, whatever it is told.
  const shown = (need: Need) => ({ id: need.id, title: need.title, ask: need.ask, why: need.why, writes: need.writes, trait: need.trait, given: given.get(need.id) })
  return {
    phase: p.phase,
    brand: { name: brand.name, language: brand.language, status: brand.status },
    next: p.next ? { sections: p.next.sections, revisit: p.phase === 'revisit', basis, needs: p.next.needs.map(shown), extras: p.next.extras.map(shown), earlier: decisions.map(d => ({ id: `D${d.n}`, section: d.section, text: d.text, restsOn: links.filter(l => l.decision === d.n).map(l => `D${l.restsOn}`) })) } : undefined,
    direction: direction ? `${direction}: ${DIRECTIONS[direction]}` : undefined,
    context: { sources: told, text: compileContext(sources, start) },
    waiting: p.waiting,
    mine: p.mine,
    progress: p.progress.map(s => ({ ...s, assignee: s.assignee ? (names.get(s.assignee) ?? 'someone') : null, assigneeId: s.assignee }))
  }
}

// One decision settles one need or more, all of the same topic, and remembers the decisions it rests on. A second
// decision for a need that is already settled is fine: a follow-up question may give one.
export function writeDecision(ctx: Ctx, input: { settles: string[], text: string, restsOn?: number[], approved?: boolean, assumption?: boolean }) {
  const needs = [...new Set(input.settles)].map((id) => {
    const found = needById(id)
    if (!found) throw new Refused(`There is no need "${id}".`)
    return found
  })
  const [first] = needs
  if (!first) throw new Refused('Say which need this decision settles.')
  if (needs.some(n => n.section !== first.section)) throw new Refused('One decision belongs to one topic. Write a decision for each topic.')
  mustHold(ctx, first)
  return ctx.store.transaction(() => {
    const brand = brandOf(ctx)
    const number = Math.max(brand.nextDecision, highestNumber(brand.doc)) + 1
    // A link only names a decision that is in the book: whatever else a model names is left out.
    const known = new Set(decisionsOf(brand.doc).map(d => d.n))
    const restsOn = [...new Set(input.restsOn ?? [])].filter(n => known.has(n))
    try {
      addDecision(brand.doc, first.section, input.text, number)
      if (input.approved) approveDecisions(brand.doc, [number])
    } catch (error) {
      throw new Refused((error as Error).message)
    }
    commit(ctx, brand.doc, number)
    ctx.store.linkDecision(ctx.projectId, number, { needs: needs.map(n => n.id), restsOn, assumption: input.assumption })
    for (const n of needs) {
      ctx.store.setQuestionState(ctx.projectId, n.id, 'answered', ctx.user.id)
      ctx.store.setNeedAnswer(ctx.projectId, n.id, null)
    }
    return { id: `D${number}`, status: input.approved ? 'approved' as const : 'draft' as const, section: first.section, restsOn: restsOn.map(n => `D${n}`) }
  })
}

// What the owner answered on a card, kept until the topic is approved: stopping halfway loses nothing.
export function keepAnswer(ctx: Ctx, needId: string, answer: string) {
  const need = needById(needId)
  if (!need) throw new Refused(`There is no need "${needId}".`)
  mustHold(ctx, need)
  ctx.store.setNeedAnswer(ctx.projectId, needId, answer.trim().slice(0, 2000) || null)
}

// Skipping puts the question aside: no decision is written, the interview moves on, and the question comes back
// after the others. Skipping a skipped question again sends it to the back of the line.
export function skipQuestion(ctx: Ctx, questionId: string) {
  const question = needById(questionId)
  if (!question) throw new Refused(`There is no need "${questionId}".`)
  mustHold(ctx, question)
  if (ctx.store.listQuestionStates(ctx.projectId).some(s => s.questionId === questionId && s.state === 'answered')) return
  ctx.store.setNeedAnswer(ctx.projectId, questionId, null)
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

// Give a decision another text. What rests on it needs another look; nothing else is touched. On the page of the book an
// approved decision goes back to draft. In the interview the owner's word is the approval.
export function changeDecision(ctx: Ctx, n: number, text: string, why?: string, approve = false) {
  return ctx.store.transaction(() => {
    const before = decisionsOf(brandOf(ctx).doc).find(d => d.n === n)
    editBook(ctx, (doc) => {
      editDecision(doc, n, text, why)
      if (approve) approveDecisions(doc, [n])
    })
    ctx.store.clearReviews(ctx.projectId, n)
    if (before!.text !== decisionsOf(brandOf(ctx).doc).find(d => d.n === n)!.text) ctx.store.reviewDependents(ctx.projectId, n)
  })
}

// The book in another language, with every line as the owner accepted it. `was` is what the owner saw: when somebody
// changed the book in the meantime nothing is written and the answer is false. What rests on what stays as it is: no decision was taken back.
export function changeLanguage(ctx: Ctx, language: Language, lines: { n: number, was: string, text: string }[]): boolean {
  return ctx.store.transaction(() => {
    const now = decisionsOf(brandOf(ctx).doc).filter(d => d.section !== 'Changes')
    const given = new Map(lines.map(l => [l.n, l]))
    if (now.length !== given.size || now.some(d => given.get(d.n)?.was !== d.text)) return false
    try {
      editBook(ctx, doc => translateDoc(doc, language, new Map(lines.map(l => [l.n, l.text])), languageChange(language, facts(doc).language)))
    } catch (error) {
      throw error instanceof Refused ? error : new Refused((error as Error).message)
    }
    return true
  })
}

const CHANGED: Record<string, (n: number) => string> = { nl: n => `D${n} is gewijzigd.`, fr: n => `D${n} a changé.` }

// The answer to "does this still hold?": it does, or here is what it should say.
export function reviewDecision(ctx: Ctx, n: number, text?: string) {
  const { doc } = brandOf(ctx)
  const decision = decisionsOf(doc).find(d => d.n === n)
  const because = ctx.store.listReviews(ctx.projectId).find(r => r.decision === n)?.because
  if (!decision || because === undefined) throw new Refused(`D${n} does not need another look.`)
  if (ctx.kind !== 'owner') mustTouch(ctx, decision.section)
  if (!text || text === decision.text) return ctx.store.clearReviews(ctx.projectId, n)
  try {
    changeDecision(ctx, n, text, (CHANGED[facts(doc).language] ?? (x => `D${x} changed.`))(because), ctx.kind === 'owner')
  } catch (error) {
    throw new Refused((error as Error).message)
  }
}

// Take a decision out of the book. What it settled is open again, unless another decision settles it too.
export function dropDecision(ctx: Ctx, n: number, why?: string) {
  return ctx.store.transaction(() => {
    editBook(ctx, doc => removeDecision(doc, n, why))
    ctx.store.clearQuestionStates(ctx.projectId, ctx.store.unlinkDecision(ctx.projectId, n))
    ctx.store.detachComments(ctx.projectId, [n])
  })
}

// Replace the book with an imported one. The numbers already given stay taken, and the progress follows the text: a
// need is settled when its section holds a decision, which is all a file can tell us. What a decision rests on is not
// in the file, so it is kept only for a decision that comes back word for word.
export function importBook(ctx: Ctx, text: string): { issues: { line: number, message: string }[], warnings: { line: number, message: string }[] } {
  const checked = checkText(text)
  if (checked.issues.length) return { issues: checked.issues, warnings: checked.warnings }
  ctx.store.transaction(() => {
    const before = ctx.store.getBrand(ctx.projectId)
    const { doc } = parseDoc(text)
    const next = Math.max(before?.nextDecision ?? 0, highestNumber(doc))
    ctx.store.saveBrand(ctx.projectId, doc, next)
    const was = new Map(before ? decisionsOf(before.doc).map(d => [d.n, d.text]) : [])
    ctx.store.keepLinks(ctx.projectId, decisionsOf(doc).filter(d => was.get(d.n) === d.text).map(d => d.n))
    const is = new Map(decisionsOf(doc).map(d => [d.n, d.text]))
    ctx.store.detachComments(ctx.projectId, [...was].filter(([n, text]) => is.get(n) !== text).map(([n]) => n))
    const filled = new Set(doc.sections.filter(s => s.lines.some(l => 'd' in l)).map(s => s.heading))
    ctx.store.clearQuestionStates(ctx.projectId, NEEDS.map(item => item.id))
    for (const item of NEEDS) if (filled.has(item.section)) ctx.store.setQuestionState(ctx.projectId, item.id, 'answered', ctx.user.id)
  })
  return { issues: [], warnings: checked.warnings }
}

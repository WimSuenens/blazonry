// What the people of a project say to each other about the brand book: a comment, or a proposal for another text, at one
// decision or about the book as a whole. Everybody in the project reads all of it. It is opinion, not a decision: only
// the owner takes a proposal over, no model reads it, and it is in no file that leaves the project.
import { cleanText, decisionsOf } from '../interview/brand'
import type { Doc } from '../interview/brand'
import { Refused } from '../interview/session'
import type { Ctx } from '../interview/session'
import type { CommentRow } from '../utils/store'

export const MAX_COMMENTS = 1000
export const MAX_COMMENT = 2000
export type Kind = CommentRow['kind']

interface Said { id: string, text: string, author: string, owner: boolean, mine: boolean, at: string, edited: boolean, unseen: boolean, can: { edit: boolean, remove: boolean } }
export type Reply = Said
export interface Thread extends Omit<Said, 'can'> {
  decision: number | null
  kind: Kind
  // The text it was written about, when the decision says something else by now.
  earlierText: string | null
  closed: null | 'closed' | 'taken'
  // Taken away by its author or the owner while there were answers under it: the answers stay.
  deleted: boolean
  replies: Reply[]
  can: { edit: boolean, remove: boolean, close: boolean, reply: boolean, take: boolean }
}
export interface Comments { book: Thread[], decisions: Record<number, Thread[]>, gone: Thread[], latest: string | null }

// New for somebody: another person wrote it, after the newest comment this person was shown.
const unseenBy = (r: CommentRow, viewerId: string, seen: string) => !r.deleted && r.userId !== viewerId && r.createdAt > seen

// For the rail and the list of projects: how many are open, and how many comments and answers this person has not seen.
export function countOf(store: Ctx['store'], projectId: string, viewerId: string): { open: number, unseen: number } {
  const rows = store.listComments(projectId)
  const seen = store.commentsSeen(projectId, viewerId)
  return { open: rows.filter(r => !r.parentId && !r.closed).length, unseen: rows.filter(r => unseenBy(r, viewerId, seen)).length }
}

type Reader = Pick<Ctx, 'store' | 'projectId'> & { ownerId: string, doc: Doc, viewer: { id: string, may: 'owner' | 'member' | 'read' } }

export function commentsOf({ store, projectId, ownerId, doc, viewer }: Reader): Comments {
  const rows = store.listComments(projectId)
  const seen = store.commentsSeen(projectId, viewer.id)
  const now = new Map(decisionsOf(doc).filter(d => d.section !== 'Changes').map(d => [d.n, d.text]))
  const writes = viewer.may !== 'read'
  const owns = (r: CommentRow) => writes && (viewer.may === 'owner' || r.userId === viewer.id)
  const said = (r: CommentRow) => ({ id: r.id, text: r.text, author: r.author, owner: r.userId === ownerId, mine: r.userId === viewer.id, at: r.createdAt, edited: r.editedAt !== null, unseen: unseenBy(r, viewer.id, seen) })
  const out: Comments = { book: [], decisions: {}, gone: [], latest: rows.at(-1)?.createdAt ?? null }
  for (const r of rows.filter(r => !r.parentId)) {
    const answers = rows.filter(a => a.parentId === r.id)
    const open = !r.closed
    const thread: Thread = {
      ...said(r),
      decision: r.decision,
      kind: r.kind,
      earlierText: r.decision === null ? null : r.detached ? r.about : now.get(r.decision) === r.about ? null : r.about,
      closed: r.closed,
      deleted: r.deleted,
      replies: answers.map((a, i) => ({ ...said(a), can: { edit: writes && open && a.userId === viewer.id && i === answers.length - 1, remove: owns(a) } })),
      can: {
        edit: writes && open && !r.deleted && !r.detached && r.userId === viewer.id && !answers.length,
        remove: owns(r) && !r.deleted,
        close: owns(r),
        reply: writes && open,
        take: viewer.may === 'owner' && open && r.kind === 'proposal' && !r.deleted && !r.detached
      }
    }
    if (r.decision === null) out.book.push(thread)
    else if (r.detached || !now.has(r.decision)) out.gone.push(thread)
    else (out.decisions[r.decision] ??= []).push(thread)
  }
  return out
}

const written = (kind: Kind, text: string) => {
  if (kind === 'proposal') return cleanText(text)
  const clean = text.trim()
  if (!clean) throw new Refused('Write something first.')
  return clean
}

// `seen` is the decision as the person read it. Somebody can have changed it while they were writing.
export function addComment(ctx: Ctx, doc: Doc, input: { decision: number | null, kind: Kind, text: string, seen?: string }): string {
  if (ctx.store.countComments(ctx.projectId) >= MAX_COMMENTS) throw new Refused(`A project holds at most ${MAX_COMMENTS} comments. Remove some first.`)
  if (input.decision === null) {
    if (input.kind === 'proposal') throw new Refused('Another text is proposed at a decision.')
    return ctx.store.addComment(ctx.projectId, { userId: ctx.user.id, decision: null, kind: 'comment', text: written('comment', input.text), about: '' })
  }
  const decision = decisionsOf(doc).find(d => d.n === input.decision && d.section !== 'Changes')
  if (!decision) throw new Refused(`D${input.decision} does not exist.`)
  if (input.seen !== decision.text) throw new Refused('This decision changed while you were writing. Read it again first.')
  const text = written(input.kind, input.text)
  if (input.kind === 'proposal' && text === decision.text) throw new Refused('This is the text the decision already has.')
  return ctx.store.addComment(ctx.projectId, { userId: ctx.user.id, decision: decision.n, kind: input.kind, text, about: decision.text })
}

// What may be done is asked of the same list that the page shows, so a button and its route cannot disagree.
function find(ctx: Ctx, doc: Doc, id: string) {
  const all = commentsOf({ ...ctx, doc, ownerId: '', viewer: { id: ctx.user.id, may: ctx.kind } })
  const threads = [...all.book, ...Object.values(all.decisions).flat(), ...all.gone]
  const thread = threads.find(t => t.id === id)
  if (thread) return { thread, reply: null }
  for (const t of threads) {
    const reply = t.replies.find(r => r.id === id)
    if (reply) return { thread: t, reply }
  }
  throw new Refused('This comment does not exist any more.')
}

export function replyTo(ctx: Ctx, doc: Doc, id: string, text: string): string {
  const { thread, reply } = find(ctx, doc, id)
  if (reply) throw new Refused('This comment does not exist any more.')
  if (!thread.can.reply) throw new Refused('This comment is closed. Open it again first.')
  if (ctx.store.countComments(ctx.projectId) >= MAX_COMMENTS) throw new Refused(`A project holds at most ${MAX_COMMENTS} comments. Remove some first.`)
  return ctx.store.addComment(ctx.projectId, { userId: ctx.user.id, parentId: id, decision: thread.decision, kind: 'comment', text: written('comment', text), about: '' })
}

export function editComment(ctx: Ctx, doc: Doc, id: string, text: string) {
  const { thread, reply } = find(ctx, doc, id)
  if (!(reply ?? thread).can.edit) throw new Refused('This comment cannot be changed any more.')
  const clean = written(reply ? 'comment' : thread.kind, text)
  // Who rewrites a comment has the decision of today in front of them.
  const now = thread.decision === null ? undefined : decisionsOf(doc).find(d => d.n === thread.decision)?.text
  ctx.store.editComment(ctx.projectId, id, clean, reply ? '' : now ?? '')
}

export function removeComment(ctx: Ctx, doc: Doc, id: string) {
  const { thread, reply } = find(ctx, doc, id)
  if (!(reply ?? thread).can.remove) throw new Refused('This comment is not yours to change.')
  ctx.store.transaction(() => {
    if (!reply && thread.replies.length) return ctx.store.emptyComment(ctx.projectId, id)
    ctx.store.deleteComment(ctx.projectId, id)
    // The last answer under a comment that was taken away takes its place with it.
    if (reply && thread.deleted && thread.replies.length === 1) ctx.store.deleteComment(ctx.projectId, thread.id)
  })
}

export function closeComment(ctx: Ctx, doc: Doc, id: string, closed: boolean) {
  const { thread, reply } = find(ctx, doc, id)
  if (reply || !thread.can.close) throw new Refused('This comment is not yours to change.')
  ctx.store.closeComment(ctx.projectId, id, closed ? 'closed' : null)
}

// Asked before the decision is rewritten: is this a proposal for this decision that can be taken over?
export function mustBeTakeable(ctx: Ctx, doc: Doc, id: string, n: number) {
  const { thread, reply } = find(ctx, doc, id)
  if (reply || thread.decision !== n || !thread.can.take) throw new Refused('This proposal cannot be taken over any more.')
}

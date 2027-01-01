import type { Direction } from '../interview/scene'
import type { Start } from '../context/compile'
import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { migrations } from '../db/migrations'
import type { Role } from './access'
import { hashToken, newToken } from './crypto'
import type { Sealed } from './crypto'
import type { Doc } from '../interview/brand'

export interface User { id: string, email: string, name: string, role: Role, createdAt: string, disabledAt: string | null }
export interface Credential { id: string, userId: string, publicKey: Uint8Array, counter: number, transports: string[] | null, label: string | null, createdAt: string }
export interface Invitation { id: string, kind: 'invite' | 'recovery', email: string, role: 'owner' | 'collaborator' | null, userId: string | null, projectId: string | null, invitedBy: string, createdAt: string, expiresAt: string, acceptedAt: string | null, revokedAt: string | null }
export interface ContextSource { id: string, projectId: string, kind: 'text' | 'url', title: string, url: string | null, file: string | null, extract: string, createdAt: string, updatedAt: string }
export interface CommentRow { id: string, parentId: string | null, userId: string, author: string, decision: number | null, kind: 'comment' | 'proposal', text: string, about: string, createdAt: string, editedAt: string | null, closed: 'closed' | 'taken' | null, detached: boolean, deleted: boolean }
export interface Project { id: string, name: string, ownerId: string, createdAt: string }

export const SESSION_DAYS = 14
export const INVITATION_DAYS = 7
export const CHALLENGE_MINUTES = 5

type Row = Record<string, unknown>
const iso = (date: Date) => date.toISOString()
const addDays = (date: Date, days: number) => new Date(date.getTime() + days * 86_400_000)

const toUser = (r: Row): User => ({ id: r.id as string, email: r.email as string, name: r.name as string, role: r.role as Role, createdAt: r.created_at as string, disabledAt: (r.disabled_at as string | null) ?? null })
const toCredential = (r: Row): Credential => ({ id: r.id as string, userId: r.user_id as string, publicKey: new Uint8Array(r.public_key as Uint8Array), counter: r.counter as number, transports: r.transports ? JSON.parse(r.transports as string) : null, label: (r.label as string | null) ?? null, createdAt: r.created_at as string })
const toInvitation = (r: Row): Invitation => ({ id: r.id as string, kind: r.kind as Invitation['kind'], email: r.email as string, role: (r.role as Invitation['role']) ?? null, userId: (r.user_id as string | null) ?? null, projectId: (r.project_id as string | null) ?? null, invitedBy: r.invited_by as string, createdAt: r.created_at as string, expiresAt: r.expires_at as string, acceptedAt: (r.accepted_at as string | null) ?? null, revokedAt: (r.revoked_at as string | null) ?? null })
const toProject = (r: Row): Project => ({ id: r.id as string, name: r.name as string, ownerId: r.owner_id as string, createdAt: r.created_at as string })

const toContext = (r: Row): ContextSource => ({ id: r.id as string, projectId: r.project_id as string, kind: r.kind as ContextSource['kind'], title: r.title as string, url: (r.url as string | null) ?? null, file: (r.file as string | null) ?? null, extract: r.extract as string, createdAt: r.created_at as string, updatedAt: r.updated_at as string })

export class Conflict extends Error {}

export function migrate(db: DatabaseSync) {
  db.exec('PRAGMA foreign_keys = ON')
  db.exec('CREATE TABLE IF NOT EXISTS _migrations (id INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL)')
  const done = new Set((db.prepare('SELECT id FROM _migrations').all() as Row[]).map(r => r.id as number))
  for (const m of migrations) {
    if (done.has(m.id)) continue
    db.exec('BEGIN')
    try {
      db.exec(m.sql)
      db.prepare('INSERT INTO _migrations (id, name, applied_at) VALUES (?, ?, ?)').run(m.id, m.name, iso(new Date()))
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
}

// Everything the app asks of the database, in one place. The clock is a parameter so tests can move it.
export function createStore(db: DatabaseSync, now: () => Date = () => new Date()) {
  const q = (sql: string, ...args: (string | number | null | Uint8Array)[]) => db.prepare(sql).all(...args) as Row[]
  const one = (sql: string, ...args: (string | number | null | Uint8Array)[]) => q(sql, ...args)[0]
  const run = (sql: string, ...args: (string | number | null | Uint8Array)[]) => db.prepare(sql).run(...args)
  // A transaction inside a transaction joins it: only the outermost one begins and commits, and an error rolls back all.
  let depth = 0
  const transaction = <T>(work: () => T): T => {
    if (depth > 0) return work()
    db.exec('BEGIN')
    depth++
    try {
      const result = work()
      db.exec('COMMIT')
      return result
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    } finally {
      depth--
    }
  }
  const stamp = () => iso(now())
  const maybe = <T>(row: Row | undefined, convert: (r: Row) => T): T | undefined => row ? convert(row) : undefined

  const store = {
    transaction,

    // users
    adminExists: () => one(`SELECT 1 AS x FROM users WHERE role = 'admin'`) !== undefined,
    createUser(input: { email: string, name: string, role: Role, id?: string }): User {
      const id = input.id ?? randomUUID()
      try {
        run('INSERT INTO users (id, email, name, role, created_at) VALUES (?, ?, ?, ?, ?)', id, input.email.trim(), input.name.trim(), input.role, stamp())
      } catch (error) {
        if (error instanceof Error && /UNIQUE/.test(error.message)) throw new Conflict(input.role === 'admin' && /role/.test(error.message) ? 'admin exists' : 'email in use')
        throw error
      }
      return store.getUser(id)!
    },
    getUser: (id: string) => maybe(one('SELECT * FROM users WHERE id = ?', id), toUser),
    getUserByEmail: (email: string) => maybe(one('SELECT * FROM users WHERE email = ?', email.trim()), toUser),
    listUsers: () => q('SELECT u.*, (SELECT COUNT(*) FROM credentials c WHERE c.user_id = u.id) AS passkeys, EXISTS (SELECT 1 FROM key_slots k WHERE k.user_id = u.id) AS has_key FROM users u ORDER BY u.created_at')
      .map(r => ({ ...toUser(r), passkeys: r.passkeys as number, hasKey: Boolean(r.has_key) })),
    setDisabled(id: string, disabled: boolean) {
      run('UPDATE users SET disabled_at = ? WHERE id = ?', disabled ? stamp() : null, id)
      if (disabled) run('DELETE FROM sessions WHERE user_id = ?', id)
    },

    // passkeys
    addCredential(c: { id: string, userId: string, publicKey: Uint8Array, counter: number, transports?: string[], label?: string }) {
      run('INSERT INTO credentials (id, user_id, public_key, counter, transports, label, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', c.id, c.userId, c.publicKey, c.counter, c.transports ? JSON.stringify(c.transports) : null, c.label ?? null, stamp())
    },
    getCredential: (id: string) => maybe(one('SELECT * FROM credentials WHERE id = ?', id), toCredential),
    listCredentials: (userId: string) => q('SELECT * FROM credentials WHERE user_id = ? ORDER BY created_at', userId).map(toCredential),
    setCounter: (id: string, counter: number) => run('UPDATE credentials SET counter = ? WHERE id = ?', counter, id),
    deleteCredential(userId: string, id: string): boolean {
      if (store.listCredentials(userId).length <= 1) return false
      return Number(run('DELETE FROM credentials WHERE id = ? AND user_id = ?', id, userId).changes) > 0
    },

    // sessions: the cookie holds a random token, the table its hash
    createSession(userId: string): string {
      const token = newToken()
      run('DELETE FROM sessions WHERE expires_at < ?', stamp())
      run('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)', hashToken(token), userId, stamp(), iso(addDays(now(), SESSION_DAYS)))
      return token
    },
    userForSession(token: string): User | undefined {
      const r = one('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ? AND u.disabled_at IS NULL', hashToken(token), stamp())
      return r ? toUser(r) : undefined
    },
    deleteSession: (token: string) => run('DELETE FROM sessions WHERE token_hash = ?', hashToken(token)),

    // WebAuthn challenges: one use, a few minutes
    saveChallenge(kind: string, challenge: string, payload: unknown): string {
      const id = newToken()
      run('DELETE FROM challenges WHERE expires_at < ?', stamp())
      run('INSERT INTO challenges (id, kind, challenge, payload, expires_at) VALUES (?, ?, ?, ?, ?)', id, kind, challenge, JSON.stringify(payload), iso(new Date(now().getTime() + CHALLENGE_MINUTES * 60_000)))
      return id
    },
    takeChallenge(id: string, kind: string): { challenge: string, payload: unknown } | undefined {
      const r = one('SELECT * FROM challenges WHERE id = ? AND kind = ? AND expires_at > ?', id, kind, stamp())
      run('DELETE FROM challenges WHERE id = ?', id)
      return r ? { challenge: r.challenge as string, payload: JSON.parse(r.payload as string) } : undefined
    },

    // invitations: the link carries the token, the table its hash
    createInvitation(input: { kind: 'invite' | 'recovery', email: string, role?: 'owner' | 'collaborator', userId?: string, projectId?: string, invitedBy: string }): { invitation: Invitation, token: string } {
      if (input.kind === 'invite' && store.getUserByEmail(input.email)) throw new Conflict('email in use')
      const token = newToken()
      const id = randomUUID()
      run('INSERT INTO invitations (id, token_hash, kind, email, role, user_id, project_id, invited_by, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', id, hashToken(token), input.kind, input.email.trim(), input.role ?? null, input.userId ?? null, input.projectId ?? null, input.invitedBy, stamp(), iso(addDays(now(), INVITATION_DAYS)))
      return { invitation: toInvitation(one('SELECT * FROM invitations WHERE id = ?', id)!), token }
    },
    // A usable invitation: not accepted, not revoked, not expired.
    openInvitation(token: string): Invitation | undefined {
      const r = one('SELECT * FROM invitations WHERE token_hash = ? AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at > ?', hashToken(token), stamp())
      return r ? toInvitation(r) : undefined
    },
    getInvitation: (id: string) => maybe(one('SELECT * FROM invitations WHERE id = ?', id), toInvitation),
    listInvitations: (invitedBy: string) => q('SELECT * FROM invitations WHERE invited_by = ? ORDER BY created_at DESC', invitedBy).map(toInvitation),
    revokeInvitation: (id: string) => run('UPDATE invitations SET revoked_at = ? WHERE id = ? AND accepted_at IS NULL AND revoked_at IS NULL', stamp(), id),
    markAccepted: (id: string) => run('UPDATE invitations SET accepted_at = ? WHERE id = ?', stamp(), id),

    // projects
    createProject(ownerId: string, name: string): Project {
      const id = randomUUID()
      run('INSERT INTO projects (id, name, owner_id, created_at) VALUES (?, ?, ?, ?)', id, name.trim(), ownerId, stamp())
      return store.getProject(id)!
    },
    getProject: (id: string) => maybe(one('SELECT * FROM projects WHERE id = ?', id), toProject),
    // What a user sees in a list: their own projects, the ones they belong to, and (admin) the ones with an active grant.
    listProjectsFor(user: { id: string, role: Role }): Project[] {
      if (user.role === 'admin') return q('SELECT p.* FROM projects p JOIN project_admin_grants g ON g.project_id = p.id AND g.revoked_at IS NULL ORDER BY p.created_at DESC').map(toProject)
      return q('SELECT * FROM projects WHERE owner_id = ? OR id IN (SELECT project_id FROM project_members WHERE user_id = ?) ORDER BY created_at DESC', user.id, user.id).map(toProject)
    },
    addMember: (projectId: string, userId: string) => run('INSERT OR IGNORE INTO project_members (project_id, user_id, added_at) VALUES (?, ?, ?)', projectId, userId, stamp()),
    removeMember(projectId: string, userId: string) {
      run('DELETE FROM project_members WHERE project_id = ? AND user_id = ?', projectId, userId)
      // What was handed to the person goes back to the owner.
      run('DELETE FROM section_assignments WHERE project_id = ? AND user_id = ?', projectId, userId)
    },
    isMember: (projectId: string, userId: string) => one('SELECT 1 AS x FROM project_members WHERE project_id = ? AND user_id = ?', projectId, userId) !== undefined,
    listMembers: (projectId: string) => q('SELECT u.* FROM project_members m JOIN users u ON u.id = m.user_id WHERE m.project_id = ? ORDER BY m.added_at', projectId).map(toUser),

    // the owner's grant to the admin
    grantAdmin(projectId: string, grantedBy: string) {
      if (!store.adminGrantActive(projectId)) run('INSERT INTO project_admin_grants (id, project_id, granted_by, granted_at) VALUES (?, ?, ?, ?)', randomUUID(), projectId, grantedBy, stamp())
    },
    revokeAdmin: (projectId: string) => run('UPDATE project_admin_grants SET revoked_at = ? WHERE project_id = ? AND revoked_at IS NULL', stamp(), projectId),
    adminGrantActive: (projectId: string) => one('SELECT 1 AS x FROM project_admin_grants WHERE project_id = ? AND revoked_at IS NULL', projectId) !== undefined,

    // key slots
    setKeySlot(userId: string, sealed: Sealed, setBy: string) {
      run('INSERT INTO key_slots (user_id, nonce, ciphertext, set_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (user_id) DO UPDATE SET nonce = excluded.nonce, ciphertext = excluded.ciphertext, set_by = excluded.set_by, updated_at = excluded.updated_at', userId, sealed.nonce, sealed.ciphertext, setBy, stamp(), stamp())
    },
    getKeySlot(userId: string): (Sealed & { updatedAt: string }) | undefined {
      const r = one('SELECT * FROM key_slots WHERE user_id = ?', userId)
      return r ? { nonce: Buffer.from(r.nonce as Uint8Array), ciphertext: Buffer.from(r.ciphertext as Uint8Array), updatedAt: r.updated_at as string } : undefined
    },
    deleteKeySlot: (userId: string) => run('DELETE FROM key_slots WHERE user_id = ?', userId),

    // the brand book of a project, its interview progress and who has which section
    getBrand(projectId: string): { doc: Doc, nextDecision: number, updatedAt: string } | undefined {
      return maybe(one('SELECT * FROM brand_docs WHERE project_id = ?', projectId), r => ({ doc: JSON.parse(r.doc as string) as Doc, nextDecision: r.next_decision as number, updatedAt: r.updated_at as string }))
    },
    saveBrand(projectId: string, doc: Doc, nextDecision: number) {
      run('INSERT INTO brand_docs (project_id, doc, next_decision, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT (project_id) DO UPDATE SET doc = excluded.doc, next_decision = excluded.next_decision, updated_at = excluded.updated_at', projectId, JSON.stringify(doc), nextDecision, stamp())
    },
    listQuestionStates: (projectId: string) => q('SELECT * FROM question_states WHERE project_id = ?', projectId).map(r => ({ questionId: r.question_id as string, state: r.state as 'answered' | 'skipped', userId: r.user_id as string, at: r.updated_at as string })),
    setQuestionState: (projectId: string, questionId: string, state: 'answered' | 'skipped', userId: string) => run('INSERT INTO question_states (project_id, question_id, state, user_id, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (project_id, question_id) DO UPDATE SET state = excluded.state, user_id = excluded.user_id, updated_at = excluded.updated_at', projectId, questionId, state, userId, stamp()),
    clearQuestionStates: (projectId: string, questionIds: string[]) => questionIds.forEach(id => run('DELETE FROM question_states WHERE project_id = ? AND question_id = ?', projectId, id)),
    // what a decision settles, and the decisions it rests on
    listDecisionLinks: (projectId: string) => q('SELECT decision, rests_on FROM decision_links WHERE project_id = ? ORDER BY decision, rests_on', projectId).map(r => ({ decision: r.decision as number, restsOn: r.rests_on as number })),
    linkDecision(projectId: string, decision: number, input: { needs: string[], restsOn: number[], assumption?: boolean }) {
      if (input.assumption) run('INSERT INTO decision_assumptions (project_id, decision) VALUES (?, ?)', projectId, decision)
      for (const id of input.needs) run('INSERT INTO decision_needs (project_id, decision, need_id) VALUES (?, ?, ?)', projectId, decision, id)
      for (const n of input.restsOn) run('INSERT INTO decision_links (project_id, decision, rests_on) VALUES (?, ?, ?)', projectId, decision, n)
    },
    listDecisionNeeds: (projectId: string) => q('SELECT decision, need_id FROM decision_needs WHERE project_id = ? ORDER BY decision', projectId).map(r => ({ decision: r.decision as number, need: r.need_id as string })),
    getDirection: (projectId: string) => (one('SELECT direction FROM project_directions WHERE project_id = ?', projectId)?.direction as Direction | undefined) ?? null,
    setDirection: (projectId: string, direction: Direction) => run('INSERT INTO project_directions (project_id, direction) VALUES (?, ?) ON CONFLICT (project_id) DO UPDATE SET direction = excluded.direction', projectId, direction),
    listAssumptions: (projectId: string) => q('SELECT decision FROM decision_assumptions WHERE project_id = ? ORDER BY decision', projectId).map(r => r.decision as number),
    clearAssumption: (projectId: string, decision: number) => run('DELETE FROM decision_assumptions WHERE project_id = ? AND decision = ?', projectId, decision),
    // decisions that need another look
    listReviews: (projectId: string) => q('SELECT decision, because, why FROM decision_reviews WHERE project_id = ? ORDER BY decision, because', projectId).map(r => ({ decision: r.decision as number, because: r.because as number, why: r.why as string })),
    addReview: (projectId: string, decision: number, because: number, why: string) => run('INSERT INTO decision_reviews (project_id, decision, because, why) VALUES (?, ?, ?, ?) ON CONFLICT (project_id, decision, because) DO UPDATE SET why = excluded.why', projectId, decision, because, why),
    clearReviews: (projectId: string, decision: number) => run('DELETE FROM decision_reviews WHERE project_id = ? AND decision = ?', projectId, decision),
    // Only what rests on it directly: when one of those changes too, its own dependents follow.
    reviewDependents: (projectId: string, decision: number) => run('INSERT OR IGNORE INTO decision_reviews (project_id, decision, because, why) SELECT project_id, decision, rests_on, \'\' FROM decision_links WHERE project_id = ? AND rests_on = ?', projectId, decision),
    listHeldTogether: (projectId: string) => q('SELECT pair FROM held_together WHERE project_id = ?', projectId).map(r => r.pair as string),
    holdTogether: (projectId: string, pair: string) => run('INSERT OR IGNORE INTO held_together (project_id, pair) VALUES (?, ?)', projectId, pair),
    // Forgets a decision; returns the needs that no other decision settles.
    unlinkDecision(projectId: string, decision: number): string[] {
      const needs = q('SELECT need_id FROM decision_needs a WHERE project_id = ? AND decision = ? AND NOT EXISTS (SELECT 1 FROM decision_needs b WHERE b.project_id = a.project_id AND b.need_id = a.need_id AND b.decision <> a.decision)', projectId, decision).map(r => r.need_id as string)
      this.reviewDependents(projectId, decision)
      run('DELETE FROM decision_reviews WHERE project_id = ? AND decision = ?', projectId, decision)
      run('DELETE FROM decision_needs WHERE project_id = ? AND decision = ?', projectId, decision)
      run('DELETE FROM decision_assumptions WHERE project_id = ? AND decision = ?', projectId, decision)
      run('DELETE FROM decision_links WHERE project_id = ? AND (decision = ? OR rests_on = ?)', projectId, decision, decision)
      return needs
    },
    // After an import: only what is about these decisions stays.
    keepLinks(projectId: string, decisions: number[]) {
      const kept = JSON.stringify(decisions)
      run('DELETE FROM decision_needs WHERE project_id = ? AND decision NOT IN (SELECT value FROM json_each(?))', projectId, kept)
      run('DELETE FROM decision_assumptions WHERE project_id = ? AND decision NOT IN (SELECT value FROM json_each(?))', projectId, kept)
      run('DELETE FROM decision_reviews WHERE project_id = ? AND decision NOT IN (SELECT value FROM json_each(?))', projectId, kept)
      run('DELETE FROM decision_links WHERE project_id = ? AND (decision NOT IN (SELECT value FROM json_each(?)) OR rests_on NOT IN (SELECT value FROM json_each(?)))', projectId, kept, kept)
    },

    // answers of a topic that is not approved yet
    listNeedAnswers: (projectId: string) => new Map(q('SELECT need_id, answer FROM need_answers WHERE project_id = ?', projectId).map(r => [r.need_id as string, r.answer as string])),
    setNeedAnswer: (projectId: string, needId: string, answer: string | null) => answer === null
      ? run('DELETE FROM need_answers WHERE project_id = ? AND need_id = ?', projectId, needId)
      : run('INSERT INTO need_answers (project_id, need_id, answer) VALUES (?, ?, ?) ON CONFLICT (project_id, need_id) DO UPDATE SET answer = excluded.answer', projectId, needId, answer),

    // where the owner stands before the interview
    getStart: (projectId: string): Start => {
      const r = one('SELECT reason, existing, recognised FROM project_starts WHERE project_id = ?', projectId)
      return { reason: (r?.reason as string) ?? '', existing: (r?.existing as string) ?? '', recognised: (r?.recognised as string) ?? '' }
    },
    setStart: (projectId: string, s: Start) => run('INSERT INTO project_starts (project_id, reason, existing, recognised) VALUES (?, ?, ?, ?) ON CONFLICT (project_id) DO UPDATE SET reason = excluded.reason, existing = excluded.existing, recognised = excluded.recognised', projectId, s.reason, s.existing, s.recognised),

    listAssignments: (projectId: string) => q('SELECT * FROM section_assignments WHERE project_id = ?', projectId).map(r => ({ section: r.section as string, userId: r.user_id as string })),
    assignSection: (projectId: string, section: string, userId: string) => run('INSERT INTO section_assignments (project_id, section, user_id, assigned_at) VALUES (?, ?, ?, ?) ON CONFLICT (project_id, section) DO UPDATE SET user_id = excluded.user_id, assigned_at = excluded.assigned_at', projectId, section, userId, stamp()),
    unassignSection: (projectId: string, section: string) => run('DELETE FROM section_assignments WHERE project_id = ? AND section = ?', projectId, section),

    // context sources: what the owner supplied before the interview
    listContext: (projectId: string) => q('SELECT * FROM context_sources WHERE project_id = ? ORDER BY created_at, id', projectId).map(toContext),
    getContext: (projectId: string, id: string) => {
      const r = one('SELECT * FROM context_sources WHERE project_id = ? AND id = ?', projectId, id)
      return r ? toContext(r) : undefined
    },
    addContext: (projectId: string, input: { kind: ContextSource['kind'], title: string, url?: string | null, file?: string | null, extract: string }) => {
      const id = randomUUID()
      run('INSERT INTO context_sources (id, project_id, kind, title, url, file, extract, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', id, projectId, input.kind, input.title, input.url ?? null, input.file ?? null, input.extract, stamp(), stamp())
      return id
    },
    updateContext: (projectId: string, id: string, extract: string) => run('UPDATE context_sources SET extract = ?, updated_at = ? WHERE project_id = ? AND id = ?', extract, stamp(), projectId, id),
    deleteContext: (projectId: string, id: string) => run('DELETE FROM context_sources WHERE project_id = ? AND id = ?', projectId, id),

    // feedback files: what readers sent back about the presentation
    listFeedbackFiles: (projectId: string) => q('SELECT id, reader, text, created_at FROM feedback_files WHERE project_id = ? ORDER BY created_at, id', projectId).map(r => ({ id: r.id as string, reader: r.reader as string, text: r.text as string, createdAt: r.created_at as string })),
    addFeedbackFile: (projectId: string, reader: string, text: string) => {
      const id = randomUUID()
      run('INSERT INTO feedback_files (id, project_id, reader, text, created_at) VALUES (?, ?, ?, ?, ?)', id, projectId, reader, text, stamp())
      return id
    },
    deleteFeedbackFile: (projectId: string, id: string) => (run('DELETE FROM feedback_files WHERE project_id = ? AND id = ?', projectId, id) as { changes: number | bigint }).changes > 0,

    // what the people of the project say about the book (server/comments/comments.ts holds the rules)
    listComments: (projectId: string): CommentRow[] => q('SELECT c.*, u.name AS author FROM comments c JOIN users u ON u.id = c.user_id WHERE c.project_id = ? ORDER BY c.created_at, c.rowid', projectId).map(r => ({
      id: r.id as string, parentId: (r.parent_id as string | null) ?? null, userId: r.user_id as string, author: r.author as string, decision: (r.decision as number | null) ?? null, kind: r.kind as CommentRow['kind'], text: r.text as string, about: r.about as string,
      createdAt: r.created_at as string, editedAt: (r.edited_at as string | null) ?? null, closed: (r.closed as CommentRow['closed']) ?? null, detached: r.detached === 1, deleted: r.deleted === 1
    })),
    countComments: (projectId: string) => Number(one('SELECT count(*) AS n FROM comments WHERE project_id = ?', projectId)!.n),
    addComment: (projectId: string, c: { userId: string, parentId?: string, decision: number | null, kind: CommentRow['kind'], text: string, about: string }) => {
      const id = randomUUID()
      run('INSERT INTO comments (id, project_id, parent_id, user_id, decision, kind, text, about, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', id, projectId, c.parentId ?? null, c.userId, c.decision, c.kind, c.text, c.about, stamp())
      return id
    },
    editComment: (projectId: string, id: string, text: string, about: string) => run('UPDATE comments SET text = ?, about = ?, edited_at = ? WHERE project_id = ? AND id = ?', text, about, stamp(), projectId, id),
    emptyComment: (projectId: string, id: string) => run('UPDATE comments SET text = \'\', deleted = 1 WHERE project_id = ? AND id = ?', projectId, id),
    deleteComment: (projectId: string, id: string) => run('DELETE FROM comments WHERE project_id = ? AND id = ?', projectId, id),
    closeComment: (projectId: string, id: string, closed: CommentRow['closed']) => run('UPDATE comments SET closed = ? WHERE project_id = ? AND id = ?', closed, projectId, id),
    commentsSeen: (projectId: string, userId: string) => (one('SELECT seen_until AS at FROM comment_visits WHERE project_id = ? AND user_id = ?', projectId, userId)?.at as string | undefined) ?? '',
    // Never later than now, and never back: an older page that answers late does not make comments new again.
    seeComments: (projectId: string, userId: string, until: string) => run(`INSERT INTO comment_visits (project_id, user_id, seen_until) VALUES (?, ?, min(?, ?))
      ON CONFLICT (project_id, user_id) DO UPDATE SET seen_until = max(seen_until, excluded.seen_until)`, projectId, userId, until, stamp()),
    // The decisions with these numbers are not in the book any more. A number can come back with another text, so this stays.
    detachComments: (projectId: string, decisions: number[]) => run('UPDATE comments SET detached = 1 WHERE project_id = ? AND decision IN (SELECT value FROM json_each(?))', projectId, JSON.stringify(decisions)),

    // files of a project: fonts and their licence texts
    getFile: (projectId: string, kind: string, ref: string) => {
      const r = one('SELECT name, meta, data FROM project_files WHERE project_id = ? AND kind = ? AND ref = ?', projectId, kind, ref)
      return r ? { name: r.name as string, meta: JSON.parse(r.meta as string) as Record<string, unknown>, data: Buffer.from(r.data as Uint8Array) } : undefined
    },
    listFiles: (projectId: string, kind: string) => q('SELECT ref, name, meta, length(data) AS size FROM project_files WHERE project_id = ? AND kind = ? ORDER BY ref', projectId, kind).map(r => ({ ref: r.ref as string, name: r.name as string, meta: JSON.parse(r.meta as string) as Record<string, unknown>, size: Number(r.size) })),
    putFile: (projectId: string, kind: string, ref: string, input: { name: string, meta?: Record<string, unknown>, data: Uint8Array }) => run('INSERT INTO project_files (project_id, kind, ref, name, meta, data, created_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (project_id, kind, ref) DO UPDATE SET name = excluded.name, meta = excluded.meta, data = excluded.data, created_at = excluded.created_at', projectId, kind, ref, input.name, JSON.stringify(input.meta ?? {}), input.data, stamp()),
    deleteFile: (projectId: string, kind: string, ref: string) => run('DELETE FROM project_files WHERE project_id = ? AND kind = ? AND ref = ?', projectId, kind, ref),

    // settings
    getSetting: (key: string) => (one('SELECT value FROM settings WHERE key = ?', key)?.value as string | undefined),
    setSetting: (key: string, value: string) => run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', key, value)
  }
  return store
}

export type Store = ReturnType<typeof createStore>

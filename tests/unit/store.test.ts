import path from 'node:path'
import os from 'node:os'
import fs from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it } from 'vitest'
import { canManageProject, canReadProject, invitableRole, projectAccess } from '../../server/utils/access'
import { openKey, sealKey } from '../../server/utils/crypto'
import { allow, clientIp } from '../../server/utils/rate-limit'
import { recoverAdmin } from '../../server/utils/admin-recovery'
import { Conflict, createStore, migrate } from '../../server/utils/store'

let clock = new Date('2026-01-01T10:00:00Z')
let db: DatabaseSync
let store: ReturnType<typeof createStore>
const SECRET = 'a-test-secret-of-at-least-32-characters-long'

beforeEach(() => {
  clock = new Date('2026-01-01T10:00:00Z')
  db = new DatabaseSync(':memory:')
  migrate(db)
  store = createStore(db, () => clock)
})

const person = (email: string, role: 'admin' | 'owner' | 'collaborator') => store.createUser({ email, name: email.split('@')[0]!, role })

describe('accounts', () => {
  it('runs the migrations once', () => {
    migrate(db)
    expect((db.prepare('SELECT COUNT(*) AS n FROM _migrations').get() as { n: number }).n).toBe(10)
  })

  it('allows one admin per installation, in the database itself', () => {
    person('a@example.org', 'admin')
    expect(store.adminExists()).toBe(true)
    expect(() => person('b@example.org', 'admin')).toThrow(Conflict)
    expect(() => db.prepare(`INSERT INTO users (id, email, name, role, created_at) VALUES ('x', 'x@example.org', 'x', 'admin', 'now')`).run()).toThrow(/UNIQUE/)
  })

  it('treats an email address as one account, whatever its case', () => {
    person('Owner@Example.org', 'owner')
    expect(() => person('owner@example.org', 'owner')).toThrow(Conflict)
    expect(store.getUserByEmail('OWNER@example.org')?.role).toBe('owner')
  })

  it('does not remove the last passkey of a user', () => {
    const user = person('o@example.org', 'owner')
    store.addCredential({ id: 'c1', userId: user.id, publicKey: new Uint8Array([1]), counter: 0 })
    expect(store.deleteCredential(user.id, 'c1')).toBe(false)
    store.addCredential({ id: 'c2', userId: user.id, publicKey: new Uint8Array([2]), counter: 0 })
    expect(store.deleteCredential(user.id, 'c1')).toBe(true)
    expect(store.listCredentials(user.id).map(c => c.id)).toEqual(['c2'])
  })
})

describe('the way back for the administrator', () => {
  it('makes one recovery link when the file is there, and none otherwise', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'recover-'))
    const admin = store.createUser({ email: 'a@example.org', name: 'a', role: 'admin' })
    expect(recoverAdmin(store, dir, 'https://b.example.org/')).toBeNull()
    fs.writeFileSync(path.join(dir, 'recover-admin'), '')
    const link = recoverAdmin(store, dir, 'https://b.example.org/')!
    expect(link).toMatch(/^https:\/\/b\.example\.org\/invite\/.+/)
    expect(store.openInvitation(link.split('/').pop()!)).toMatchObject({ kind: 'recovery', userId: admin.id })
    expect(fs.existsSync(path.join(dir, 'recover-admin'))).toBe(false)
    expect(recoverAdmin(store, dir, 'https://b.example.org')).toBeNull()
  })
})

describe('the address a limit counts', () => {
  it('ignores what a client says about itself unless a proxy is in front, and then takes what the proxy added', () => {
    expect(clientIp('6.6.6.6', '10.0.0.1', false)).toBe('10.0.0.1')
    expect(clientIp('6.6.6.6, 203.0.113.9', '10.0.0.1', true)).toBe('203.0.113.9')
    expect(clientIp(undefined, '10.0.0.1', true)).toBe('10.0.0.1')
  })
})

describe('sessions', () => {
  it('finds the user of a live session, and keeps only a hash of the token', () => {
    const user = person('o@example.org', 'owner')
    const token = store.createSession(user.id)
    expect(store.userForSession(token)?.id).toBe(user.id)
    expect(JSON.stringify(db.prepare('SELECT * FROM sessions').all())).not.toContain(token)
  })

  it('ends after the lifetime, on logout and when the user is disabled', () => {
    const user = person('o@example.org', 'owner')
    const a = store.createSession(user.id)
    const b = store.createSession(user.id)
    store.deleteSession(a)
    expect(store.userForSession(a)).toBeUndefined()
    store.setDisabled(user.id, true)
    expect(store.userForSession(b)).toBeUndefined()
    store.setDisabled(user.id, false)
    const c = store.createSession(user.id)
    clock = new Date('2026-01-16T10:00:00Z')
    expect(store.userForSession(c)).toBeUndefined()
  })

  it('uses a challenge once, and not after it expired', () => {
    const id = store.saveChallenge('login', 'abc', { n: 1 })
    expect(store.takeChallenge(id, 'login')).toEqual({ challenge: 'abc', payload: { n: 1 } })
    expect(store.takeChallenge(id, 'login')).toBeUndefined()
    const late = store.saveChallenge('login', 'def', {})
    clock = new Date('2026-01-01T10:06:00Z')
    expect(store.takeChallenge(late, 'login')).toBeUndefined()
  })
})

describe('invitations', () => {
  it('is open until accepted, revoked or expired, and stores only the hash of the link token', () => {
    const admin = person('a@example.org', 'admin')
    const { invitation, token } = store.createInvitation({ kind: 'invite', email: 'new@example.org', role: 'owner', invitedBy: admin.id })
    expect(store.openInvitation(token)?.id).toBe(invitation.id)
    expect(JSON.stringify(db.prepare('SELECT * FROM invitations').all())).not.toContain(token)
    store.markAccepted(invitation.id)
    expect(store.openInvitation(token)).toBeUndefined()

    const second = store.createInvitation({ kind: 'invite', email: 'two@example.org', role: 'owner', invitedBy: admin.id })
    store.revokeInvitation(second.invitation.id)
    expect(store.openInvitation(second.token)).toBeUndefined()

    const third = store.createInvitation({ kind: 'invite', email: 'three@example.org', role: 'owner', invitedBy: admin.id })
    clock = new Date('2026-01-09T10:00:00Z')
    expect(store.openInvitation(third.token)).toBeUndefined()
  })

  it('refuses an invitation for an address that already has an account', () => {
    const admin = person('a@example.org', 'admin')
    person('taken@example.org', 'owner')
    expect(() => store.createInvitation({ kind: 'invite', email: 'TAKEN@example.org', role: 'owner', invitedBy: admin.id })).toThrow(Conflict)
  })
})

describe('who may open a project', () => {
  it('lets the owner and the members in, and a stranger not', () => {
    const admin = person('a@example.org', 'admin')
    const owner = person('o@example.org', 'owner')
    const other = person('p@example.org', 'owner')
    const member = person('m@example.org', 'collaborator')
    const project = store.createProject(owner.id, 'Bike shop')
    store.addMember(project.id, member.id)
    const access = (user: { id: string, role: 'admin' | 'owner' | 'collaborator' }) => projectAccess(user, project, { isMember: store.isMember(project.id, user.id), adminGrantActive: store.adminGrantActive(project.id) })
    expect(access(owner)).toBe('owner')
    expect(access(member)).toBe('member')
    expect(access(other)).toBeNull()
    expect(access(admin)).toBeNull()
  })

  it('lets the admin read only while the owner\'s grant is active', () => {
    const admin = person('a@example.org', 'admin')
    const owner = person('o@example.org', 'owner')
    const project = store.createProject(owner.id, 'Bike shop')
    const access = () => projectAccess(admin, project, { isMember: false, adminGrantActive: store.adminGrantActive(project.id) })
    expect(store.listProjectsFor(admin)).toEqual([])
    store.grantAdmin(project.id, owner.id)
    store.grantAdmin(project.id, owner.id)
    expect(access()).toBe('admin-read')
    expect(canReadProject(access())).toBe(true)
    expect(canManageProject(access())).toBe(false)
    expect(store.listProjectsFor(admin).map(p => p.id)).toEqual([project.id])
    store.revokeAdmin(project.id)
    expect(access()).toBeNull()
    expect(store.listProjectsFor(admin)).toEqual([])
    store.grantAdmin(project.id, owner.id)
    expect(access()).toBe('admin-read')
  })

  it('lists for a user the projects they own or belong to', () => {
    const o1 = person('o1@example.org', 'owner')
    const o2 = person('o2@example.org', 'owner')
    const member = person('m@example.org', 'collaborator')
    const a = store.createProject(o1.id, 'A')
    store.createProject(o2.id, 'B')
    store.addMember(a.id, member.id)
    expect(store.listProjectsFor(o1).map(p => p.name)).toEqual(['A'])
    expect(store.listProjectsFor(member).map(p => p.name)).toEqual(['A'])
    store.removeMember(a.id, member.id)
    expect(store.listProjectsFor(member)).toEqual([])
  })

  it('says who may invite whom', () => {
    expect(invitableRole({ id: '1', role: 'admin' })).toBe('owner')
    expect(invitableRole({ id: '1', role: 'owner' })).toBe('collaborator')
    expect(invitableRole({ id: '1', role: 'collaborator' })).toBeNull()
  })
})

describe('key slots', () => {
  const KEY = 'sk-live-0123456789abcdefSECRET'

  it('opens what it sealed, for the same user only', () => {
    const sealed = sealKey(SECRET, 'user-1', KEY)
    expect(openKey(SECRET, 'user-1', sealed)).toBe(KEY)
    expect(() => openKey(SECRET, 'user-2', sealed)).toThrow()
    expect(() => openKey('another-secret-of-at-least-32-characters', 'user-1', sealed)).toThrow()
  })

  it('refuses a slot that was changed', () => {
    const sealed = sealKey(SECRET, 'user-1', KEY)
    sealed.ciphertext[0] = sealed.ciphertext[0]! ^ 1
    expect(() => openKey(SECRET, 'user-1', sealed)).toThrow()
  })

  it('seals the same key differently every time, and keeps no plaintext in the database', () => {
    const owner = person('o@example.org', 'owner')
    const admin = person('a@example.org', 'admin')
    const one = sealKey(SECRET, owner.id, KEY)
    const two = sealKey(SECRET, owner.id, KEY)
    expect(one.ciphertext.equals(two.ciphertext)).toBe(false)
    store.setKeySlot(owner.id, one, admin.id)
    store.setKeySlot(owner.id, two, admin.id)
    const dump = JSON.stringify(db.prepare('SELECT * FROM key_slots').all()) + db.prepare('SELECT ciphertext FROM key_slots').all().map(r => Buffer.from(r.ciphertext as Uint8Array).toString('latin1')).join('')
    expect(dump).not.toContain('SECRET')
    expect(dump).not.toContain(KEY)
    expect(openKey(SECRET, owner.id, store.getKeySlot(owner.id)!)).toBe(KEY)
    store.deleteKeySlot(owner.id)
    expect(store.getKeySlot(owner.id)).toBeUndefined()
  })

  it('remembers a setting', () => {
    expect(store.getSetting('fallback_to_installation_key')).toBeUndefined()
    store.setSetting('fallback_to_installation_key', 'false')
    store.setSetting('fallback_to_installation_key', 'true')
    expect(store.getSetting('fallback_to_installation_key')).toBe('true')
  })
})

describe('feedback files', () => {
  it('keeps what readers sent back per project, and goes with the project', () => {
    const owner = person('o@example.org', 'owner')
    const a = store.createProject(owner.id, 'A')
    const b = store.createProject(owner.id, 'B')
    const id = store.addFeedbackFile(a.id, 'Ann', '{"x":1}')
    store.addFeedbackFile(b.id, 'Ben', '{}')
    expect(store.listFeedbackFiles(a.id)).toMatchObject([{ id, reader: 'Ann', text: '{"x":1}' }])
    expect(store.deleteFeedbackFile(b.id, id)).toBe(false)
    expect(store.deleteFeedbackFile(a.id, id)).toBe(true)
    expect(store.listFeedbackFiles(a.id)).toEqual([])
    expect(store.listFeedbackFiles(b.id)).toHaveLength(1)
  })
})

describe('project files', () => {
  it('keeps one file per kind and reference, replaces it, and goes with the project', () => {
    const owner = person('o@example.org', 'owner')
    const a = store.createProject(owner.id, 'A')
    store.putFile(a.id, 'font', 'heading', { name: 'one.ttf', meta: { type: 'ttf' }, data: Buffer.from([1, 2, 3]) })
    store.putFile(a.id, 'font', 'heading', { name: 'two.ttf', data: Buffer.from([4, 5]) })
    expect(store.getFile(a.id, 'font', 'heading')).toMatchObject({ name: 'two.ttf', meta: {} })
    expect([...store.getFile(a.id, 'font', 'heading')!.data]).toEqual([4, 5])
    expect(store.listFiles(a.id, 'font')).toEqual([{ ref: 'heading', name: 'two.ttf', meta: {}, size: 2 }])
    store.deleteFile(a.id, 'font', 'heading')
    expect(store.getFile(a.id, 'font', 'heading')).toBeUndefined()
  })
})

describe('rate limit', () => {
  it('lets a number of attempts through per window', () => {
    const at = 1_000_000
    expect([1, 2, 3].map(() => allow('k', 3, 60_000, at))).toEqual([true, true, true])
    expect(allow('k', 3, 60_000, at + 1)).toBe(false)
    expect(allow('k', 3, 60_000, at + 61_000)).toBe(true)
    expect(allow('other', 3, 60_000, at)).toBe(true)
  })
})

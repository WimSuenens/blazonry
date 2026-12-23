// Who may do what. Pure functions: the routes ask here, and the tests pin the rules down.
export type Role = 'admin' | 'owner' | 'collaborator'
export interface Actor { id: string, role: Role }
export type ProjectAccess = 'owner' | 'member' | 'admin-read'

// The admin has no access to a project of its own. It reads one only while the owner's grant is active.
export function projectAccess(actor: Actor, project: { ownerId: string }, facts: { isMember: boolean, adminGrantActive: boolean }): ProjectAccess | null {
  if (project.ownerId === actor.id) return 'owner'
  if (actor.role === 'admin') return facts.adminGrantActive ? 'admin-read' : null
  return facts.isMember ? 'member' : null
}

export const canManageProject = (access: ProjectAccess | null) => access === 'owner'
export const canReadProject = (access: ProjectAccess | null) => access !== null

// What an actor may invite: the admin invites owners; an owner invites collaborators into a project of their own.
export function invitableRole(actor: Actor): 'owner' | 'collaborator' | null {
  if (actor.role === 'admin') return 'owner'
  if (actor.role === 'owner') return 'collaborator'
  return null
}

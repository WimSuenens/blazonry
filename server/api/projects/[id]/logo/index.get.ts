import { facts } from '../../../../interview/brand'
import { brandOf } from '../../../../interview/session'
import { VARIANTS } from '../../../../drawing/logo'
import { logoFiles } from '../../../../presentation/project-logo'

// The logo of the project: the files the owner has, and the concepts drawn and not yet chosen. Whoever may read the
// project may read this; only the owner changes it.
export default defineEventHandler((event) => {
  const user = requireUser(event)
  const { project, access } = loadProject(event, user)
  const store = useStore()
  const { doc } = brandOf({ store, projectId: project.id, projectName: project.name })
  return {
    canEdit: access === 'owner',
    status: facts(doc).logoStatus ?? null,
    variants: VARIANTS,
    files: logoFiles(store, project.id).map(l => ({ variant: l.variant, origin: l.origin })),
    // Concepts drawn before they had a number are kept under their direction.
    concepts: store.listFiles(project.id, 'logo-concept').sort((a, b) => a.ref.localeCompare(b.ref)).map(c => ({ id: c.ref, direction: String(c.meta.direction ?? c.ref), idea: String(c.meta.idea ?? '') })),
    palette: facts(doc).colours.length,
    // What the files are shown on: the ground they are made for.
    background: facts(doc).colours.find(c => c.role === 'background')?.hex ?? '#FFFFFF'
  }
})

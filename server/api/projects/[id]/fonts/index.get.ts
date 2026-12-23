import { facts } from '../../../../interview/brand'
import { brandOf } from '../../../../interview/session'
import { fontsOf } from '../../../../presentation/project-fonts'

// The fonts of the brand book and what the owner added for each: the file, its licence text, and whether it goes into
// the files Blazonry makes. Whoever may read the project may read this; only the owner changes it.
export default defineEventHandler((event) => {
  const user = requireUser(event)
  const { project, access } = loadProject(event, user)
  const store = useStore()
  const { doc } = brandOf({ store, projectId: project.id, projectName: project.name })
  const { notes } = fontsOf(store, project.id, doc)
  const files = new Map(store.listFiles(project.id, 'font').map(f => [f.ref, f]))
  const licences = new Set(store.listFiles(project.id, 'font-licence').map(f => f.ref))
  return {
    canEdit: access === 'owner',
    fonts: facts(doc).fonts.map((font, i) => ({
      role: font.role,
      family: font.family,
      licence: font.licence,
      file: files.get(font.role) ? { name: files.get(font.role)!.name, size: files.get(font.role)!.size } : null,
      hasLicenceText: licences.has(font.role),
      embedded: notes[i]!.embedded,
      code: notes[i]!.code ?? null,
      large: notes[i]!.large ?? false
    }))
  }
})

import { facts } from '../../../../interview/brand'
import { brandOf } from '../../../../interview/session'
import { CATALOGUE, TYPES } from '../../../../templates/layouts'
import { fileName, officeName } from '../../../../templates/build'
import { markOf } from '../../../../presentation/project-mark'
import { primaryLogo } from '../../../../presentation/project-logo'
import { choicesOf } from '../../../../presentation/project-templates'

// The templates on offer, with the layouts and the mockup of every section, and what the owner has chosen. Whoever may read
// the project may read this; only the owner chooses.
export default defineEventHandler((event) => {
  const user = requireUser(event)
  const { project, access } = loadProject(event, user)
  const store = useStore()
  const { doc } = brandOf({ store, projectId: project.id, projectName: project.name })
  const f = facts(doc)
  const chosen = new Map(choicesOf(store, project.id).map(c => [c.type, c]))
  return {
    canEdit: access === 'owner',
    draft: f.status !== 'approved',
    ready: f.colours.length >= 2 && f.fonts.length >= 1,
    // Office files carry the logo as an image that the browser of the owner makes; until then the name stands there.
    withoutLogo: Boolean(primaryLogo(store, project.id)) && !markOf(store, project.id, doc),
    types: TYPES.map(id => ({
      id,
      size: CATALOGUE[id].size,
      layouts: CATALOGUE[id].layouts.map(l => ({ id: l.id, sections: l.sections.map(s => s.id) })),
      chosen: chosen.has(id) ? { layout: chosen.get(id)!.layout, note: chosen.get(id)!.note, file: fileName(id, f.version, f.status !== 'approved'), office: (CATALOGUE[id].office ?? []).map(kind => officeName(id, f.version, f.status !== 'approved', kind)) } : null
    }))
  }
})

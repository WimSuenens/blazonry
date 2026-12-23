import { decisionsOf, facts } from '../../../../interview/brand'
import { brandOf } from '../../../../interview/session'
import { SETS, decidedStroke } from '../../../../icons/library'
import { setNamed, storedSet } from '../../../../presentation/project-icons'

// The icon set of the project: the sets that can be offered, the one the book names, and the stroke its Imagery decisions
// name. Whoever may read the project may read this; only the owner changes it.
export default defineEventHandler((event) => {
  const user = requireUser(event)
  const { project, access } = loadProject(event, user)
  const store = useStore()
  const { doc } = brandOf({ store, projectId: project.id, projectName: project.name })
  const item = facts(doc).icons.find(i => i.source !== 'custom')
  const known = item && setNamed(item.set)
  const stored = known && storedSet(store, project.id, known.prefix)
  return {
    canEdit: access === 'owner',
    sets: SETS,
    decided: decidedStroke(decisionsOf(doc).filter(d => d.section === 'Imagery').map(d => d.text)),
    current: item ? { set: item.set, prefix: known?.prefix ?? null, licence: item.licence, size: item.size ?? null, stroke: item.stroke ?? null, specimens: stored ? stored.specimens.length : 0, licenceText: Boolean(stored?.licenceText) } : null
  }
})

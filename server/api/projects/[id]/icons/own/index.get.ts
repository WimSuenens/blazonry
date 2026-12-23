import { brandOf } from '../../../../../interview/session'
import { DIRECTIONS, DIRECTION_WORDS } from '../../../../../drawing/icons'
import { ownFiles, ownRules } from '../../../../../presentation/project-own-icons'

// The own icons of the project: the grid and stroke they are drawn on and where those come from, the concepts drawn and not
// yet kept, and the set that is kept. Whoever may read the project may read this; only the owner changes it.
export default defineEventHandler((event) => {
  const user = requireUser(event)
  const { project, access } = loadProject(event, user)
  const store = useStore()
  const { doc } = brandOf({ store, projectId: project.id, projectName: project.name })
  const rules = ownRules(doc)
  const brief = store.getFile(project.id, 'icon-brief', 'brief')
  const info = brief ? JSON.parse(brief.data.toString('utf8')) as { concepts: string[], ideas: Record<string, string>, placeholder: boolean } : null
  const drawn = new Set(store.listFiles(project.id, 'icon-concept').map(f => f.ref))
  return {
    canEdit: access === 'owner',
    rules: rules ? { ...rules.rules, from: rules.from } : null,
    directions: DIRECTIONS.map(id => ({ id, words: DIRECTION_WORDS[id], idea: info?.ideas[id] ?? '' })),
    concepts: info ? info.concepts.map(name => ({ name, cells: DIRECTIONS.map(d => ({ direction: d, drawn: drawn.has(`${d}.${name}`) })) })) : [],
    placeholder: info?.placeholder ?? false,
    saved: ownFiles(store, project.id).map(f => ({ name: f.name, direction: f.direction }))
  }
})

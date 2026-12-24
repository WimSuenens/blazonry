import { plan } from '../interview/plan'
import { brandOf } from '../interview/session'
import { shield } from '../interview/shield'
import type { Store } from './store'

// The shield of a stored project, for the workshop and for the list of projects.
export function shieldOf(store: Store, project: { id: string, name: string }) {
  const { doc } = brandOf({ store, projectId: project.id, projectName: project.name })
  const { progress } = plan({ states: store.listQuestionStates(project.id), assignments: store.listAssignments(project.id), viewer: { userId: '', kind: 'owner' } })
  return shield(doc, progress)
}

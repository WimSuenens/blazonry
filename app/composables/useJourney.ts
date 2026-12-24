import type { StepId, StepState } from '~~/server/interview/journey'

export interface Journey {
  name: string
  access: 'owner' | 'member' | 'admin-read'
  sources: number
  questions: { total: number, answered: number, skipped: number, open: number }
  drafts: number
  undecided: number
  drawable: boolean
  steps: { id: StepId, state: StepState }[]
  next: StepId | null
}

// Counts the changes this browser made to a project, so the rail reads the route again after each one.
const changes = ref(0)
export const projectChanged = () => {
  if (import.meta.client) changes.value++
}

// The route of one project. The layout loads it; a page only reads it.
export function useJourney(projectId: MaybeRefOrGetter<string>) {
  const all = useState<Record<string, Journey>>('journeys', () => ({}))
  const load = async () => {
    const id = toValue(projectId)
    // No access: the page says so, and the rail shows the steps without a state.
    const found = await api<Journey>(`/api/projects/${id}/journey`).catch(() => null)
    const rest = Object.fromEntries(Object.entries(all.value).filter(([key]) => key !== id))
    all.value = found ? { ...rest, [id]: found } : rest
  }
  const follow = () => {
    onMounted(load)
    watch([changes, () => toValue(projectId)], load)
  }
  return { journey: computed<Journey | null>(() => all.value[toValue(projectId)] ?? null), follow }
}

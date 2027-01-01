import type { StepId, StepState } from '~~/server/interview/journey'
import type { Tally } from '~~/server/interview/plan'
import type { FontChoice } from '~~/server/interview/scene'
import type { Shield } from '~~/server/interview/shield'

export interface Journey {
  name: string
  access: 'owner' | 'member' | 'admin-read'
  sources: number
  topics: Tally
  drafts: number
  comments: { open: number, unseen: number }
  approved: number[] // the numbers of the approved decisions
  shield: Shield
  sheet: {
    name: string | null
    core: string | null
    colours: { role: string, name: string, hex: string }[]
    fonts: FontChoice[]
    logo: boolean
  }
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

// Runs after every change to the project, also one made in the brand panel next to the page.
export const onProjectChanged = (work: () => unknown) => watch(changes, work)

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

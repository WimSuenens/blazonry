// What the drawing of the first encounter needs to know: which decision fills which part of the sheet. The drawing
// itself is made in the browser (app/utils/scene-draw.ts).
import type { Store } from '../utils/store'
import { logoFiles } from '../presentation/project-logo'
import { storedFont } from '../presentation/project-fonts'
import { decisionsOf, facts } from './brand'
import type { Font } from './brand'
import { brandOf } from './session'

// How the company sounds and moves, as three layouts. The owner chooses after Personality and tone. It is not a line of
// brand.md: it steers the drawing and tells the interviewer what the owner liked.
export const DIRECTIONS = {
  plain: 'large letters, few words, one strong field; says what happens and when',
  close: 'calm and centred; speaks like somebody who has been coming for years',
  exact: 'everything in rules and columns; shows that it adds up'
} as const
export type Direction = keyof typeof DIRECTIONS

export const PARTS = {
  who: 'audience.who', moment: 'audience.moment', meet: 'audience.meet', purpose: 'purpose.problem', values: 'purpose.values',
  alternatives: 'positioning.alternatives', proof: 'positioning.proofs', complaint: 'personality.trouble', line: 'core.line', name: 'naming.name',
  colour: 'colour.palette', type: 'type.families', logo: 'logo.sign'
} as const
export type Part = keyof typeof PARTS
// `merged`: the decision already stands in another part of the sheet, so this part is decided and stays empty.
export interface Filled { n: number, text: string, section: string, status: 'approved' | 'draft' | 'review', merged?: true }

// An imported book does not say which decision settles what: then the first decision of a section stands in its first part.
const FIRST: Record<string, Part> = { 'Audience': 'who', 'Purpose': 'purpose', 'Positioning': 'proof', 'Core message': 'line', 'Naming': 'name', 'Colour': 'colour', 'Type': 'type', 'Logo': 'logo' }

// A font as the screen needs it. `file`: the owner added the file and its licence text.
export interface FontChoice { role: string, family: string, licence?: string, fallback?: string, file?: boolean }
export const fontsToShow = (store: Store, projectId: string, fonts: Font[]): FontChoice[] => fonts.map(x => ({
  role: x.role, family: x.family, licence: x.licence, fallback: x.fallback, file: x.licence === 'open' && !!storedFont(store, projectId, x.role)?.licenceText
}))

export function sceneOf(store: Store, project: { id: string, name: string }) {
  const { doc } = brandOf({ store, projectId: project.id, projectName: project.name })
  const f = facts(doc)
  const decisions = decisionsOf(doc).filter(d => d.section !== 'Changes')
  const settles = store.listDecisionNeeds(project.id)
  const linked = new Set(settles.map(s => s.decision))
  const again = new Set(store.listReviews(project.id).map(r => r.decision))
  const parts: Partial<Record<Part, Filled>> = {}
  const used = new Set<number>()
  for (const [part, need] of Object.entries(PARTS) as [Part, string][]) {
    const numbers = settles.filter(s => s.need === need).map(s => s.decision)
    const d = decisions.filter(x => numbers.includes(x.n)).sort((a, b) => b.n - a.n)[0]
      ?? decisions.find(x => !linked.has(x.n) && FIRST[x.section] === part)
    if (!d) continue
    parts[part] = { n: d.n, text: d.text, section: d.section, status: again.has(d.n) ? 'review' : d.status, ...(used.has(d.n) ? { merged: true as const } : {}) }
    used.add(d.n)
  }
  return {
    parts,
    name: parts.name ? f.name : null,
    reason: store.getStart(project.id).reason,
    direction: store.getDirection(project.id),
    colours: f.colours,
    fonts: fontsToShow(store, project.id, f.fonts),
    logo: logoFiles(store, project.id).some(l => l.variant === 'primary'),
    last: Math.max(0, ...decisions.map(d => d.n))
  }
}

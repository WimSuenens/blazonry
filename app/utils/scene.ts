// The state of the drawing next to the interview. Pure: the page gives what is decided and what is on the table, and
// gets the sheet to draw. The pen is in scene-draw.ts.
import type { Direction, Filled, Part, sceneOf } from '~~/server/interview/scene'

export type { Direction, Part }
export type Scene = ReturnType<typeof sceneOf>
export type Place = 'site' | 'van' | 'shop'
export const PLACES: Place[] = ['site', 'van', 'shop']
export const DIRECTION_KEYS: Direction[] = ['plain', 'close', 'exact']

// The needs of the interview that have a place on the sheet.
const PART_OF: Record<string, Part> = {
  'audience.who': 'who', 'audience.moment': 'moment', 'audience.meet': 'meet', 'purpose.problem': 'purpose', 'purpose.values': 'values',
  'positioning.alternatives': 'alternatives', 'positioning.proofs': 'proof', 'personality.trouble': 'complaint', 'core.line': 'line', 'naming.name': 'name',
  'colour.palette': 'colour', 'type.families': 'type', 'logo.sign': 'logo'
}
export const partOf = (need: string): Part | undefined => PART_OF[need]

// What is on the table and not written yet: the answer on a card, or the lines of a proposal.
export interface Pending { settles: string[], text: string }
export interface Sheet extends Omit<Scene, 'parts'> { parts: Partial<Record<Part, Omit<Filled, 'n'> & { n: number | null }>> }

// A name decision is a sentence. Only a short one, or what stands between quotation marks, is a name to draw.
const quoted = (text: string) => /[“"«]\s*([^”"»]+?)\s*[”"»]/.exec(text)?.[1]
// Without quotation marks only a label goes ("Kernzin:", "Our core line:"): another colon can be part of the line itself.
const LABEL = /^(?:[\p{L}’']+\s+){0,2}(?:line|tagline|slogan|message|kernzin|kernboodschap|boodschap|slagzin|ligne|phrase|accroche)(?:\s+[\p{L}’']+){0,2}\s*:\s+/iu
export const lineOf = (text: string) => quoted(text) ?? text.replace(LABEL, '')
const nameIn = (text: string) => quoted(text) ?? (text.length <= 30 ? text.replace(/\.$/, '') : null)

export function withPending(scene: Scene, pending: Pending[], colours: Scene['colours'] = [], fonts: Scene['fonts'] = []): Sheet {
  const parts: Sheet['parts'] = { ...scene.parts }
  let name = scene.name
  for (const { settles, text } of pending) {
    if (!text.trim()) continue
    settles.flatMap(need => partOf(need) ?? []).forEach((part, i) => {
      if (part === 'name') name = nameIn(text) ?? name
      parts[part] = { n: null, text, section: '', status: 'draft', ...(i ? { merged: true as const } : {}) }
    })
  }
  return { ...scene, parts, name, colours: colours.length ? colours : scene.colours, fonts: fonts.length ? fonts : scene.fonts }
}

// The sheet as it was when the first `count` decisions stood on it. A direction comes with the tone it was chosen for.
export const stepsOf = (scene: Scene) => [...new Set(Object.values(scene.parts).map(p => p.n))].sort((a, b) => a - b)
export function rewound(scene: Scene, count: number): Sheet {
  const kept = new Set(stepsOf(scene).slice(0, count))
  const has = (part: Part) => !!scene.parts[part] && kept.has(scene.parts[part].n)
  return {
    ...scene,
    parts: Object.fromEntries(Object.entries(scene.parts).filter(([, p]) => kept.has(p.n))),
    name: has('name') ? scene.name : null,
    direction: !scene.parts.complaint || has('complaint') ? scene.direction : null,
    colours: has('colour') ? scene.colours : [],
    fonts: has('type') ? scene.fonts : [],
    logo: scene.logo && has('logo')
  }
}

// What a decision changed, to say which one did it. A second look that is due, or done, changes nothing on its own.
export const changed = (before: Scene, now: Scene) => (Object.entries(now.parts) as [Part, Filled][])
  .filter(([part, p]) => !p.merged && (before.parts[part]?.text !== p.text || (before.parts[part]?.status === 'draft' && p.status === 'approved')))
  .map(([part, p]) => ({ part, n: p.n })).sort((a, b) => a.n - b.n)

// The parts that contradict each other. A party is a decision (D4) or a line of the proposal (L1).
export function clashing(sheet: Sheet, ids: string[], pending: Pending[]): Part[] {
  const parts = ids.flatMap((id) => {
    const n = Number(id.slice(1))
    return id.startsWith('L')
      ? (pending[n - 1]?.settles ?? []).flatMap(need => partOf(need) ?? [])
      : (Object.keys(sheet.parts) as Part[]).filter(p => sheet.parts[p]!.n === n)
  })
  return [...new Set(parts)]
}

// Where a customer meets the company first is told in a sentence: the first place it names is drawn.
const NAMES: Record<Place, RegExp> = {
  site: /\b(web ?site|site|online|google|internet|search\w*|zoek\w*|opzoek\w*|recherche\w*|instagram|facebook|linkedin)\b/i,
  // The Dutch "van" is no vehicle: in English it follows a word such as "our" or "delivery".
  van: /\b((?:the|a|our|your|their|delivery|company|white) van|vans|trucks?|bestelwagens?|bestelbus\w*|camionnettes?|wagens?|voertuig\w*|véhicules?)\b/i,
  shop: /\b(shops?|stores?|showroom|storefront|workshops?|counter|winkels?|werkplaats\w*|gevel|zaak|etalage|toonbank|atelier|boutiques?|magasins?|vitrines?|comptoir)\b/i
}
export function placeOf(text: string | undefined): Place {
  const found = PLACES.map(place => ({ place, at: text?.search(NAMES[place]) ?? -1 })).filter(f => f.at >= 0).sort((a, b) => a.at - b.at)
  return found[0]?.place ?? 'site'
}

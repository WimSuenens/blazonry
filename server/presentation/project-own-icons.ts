import { decisionsOf, facts, setList } from '../interview/brand'
import type { Doc } from '../interview/brand'
import { decidedStroke } from '../icons/library'
import type { OwnRules } from '../drawing/icons'
import type { Store } from '../utils/store'

export const OWN_PATH = 'assets/icons'
export interface OwnFile { name: string, direction: string, svg: string }

// The grid and the stroke the own icons are drawn on come from the book and are never chosen here: the library set that was
// measured, an own set already in the book, or the stroke the Imagery decisions name (on the 24 px grid).
export function ownRules(doc: Doc): { rules: OwnRules, from: 'library' | 'own' | 'decision' } | null {
  const items = facts(doc).icons
  for (const [from, item] of [['library', items.find(i => i.source !== 'custom')], ['own', items.find(i => i.source === 'custom')]] as const) {
    if (item?.stroke && Number(item.stroke) > 0) return { rules: { stroke: Number(item.stroke), size: Number(item.size ?? 24) || 24 }, from }
  }
  const decided = decidedStroke(decisionsOf(doc).filter(d => d.section === 'Imagery').map(d => d.text))
  return decided ? { rules: { stroke: decided, size: 24 }, from: 'decision' } : null
}

export function ownFiles(store: Store, projectId: string): OwnFile[] {
  return store.listFiles(projectId, 'icon').flatMap((f) => {
    const file = store.getFile(projectId, 'icon', f.ref)
    return file ? [{ name: f.ref, direction: String(file.meta.direction ?? ''), svg: file.data.toString('utf8') }] : []
  })
}

export const ownSetName = (brand: string) => `${brand} icons`

// The `icons` list with the own set replaced by the saved one, or taken out. The library item stays.
export function syncOwn(doc: Doc, files: OwnFile[], rules: OwnRules) {
  const library = facts(doc).icons.filter(i => i.source !== 'custom')
  const own = files.length ? [{ set: ownSetName(facts(doc).name), source: 'custom', path: OWN_PATH, size: String(rules.size), stroke: String(rules.stroke) }] : []
  setList(doc, 'icons', [...library.map(i => ({ ...i })), ...own])
}

export interface OwnAssets { set: string, icons: { name: string, svg: string }[] }

export function ownAssets(store: Store, projectId: string, doc: Doc): OwnAssets | undefined {
  const item = facts(doc).icons.find(i => i.source === 'custom')
  const files = ownFiles(store, projectId)
  return item && files.length ? { set: item.set, icons: files.map(f => ({ name: f.name, svg: f.svg })) } : undefined
}

// The own icons inline, in the colour of the page; each names its set, as the plugin's checks expect.
export const ownRow = (a: OwnAssets, label: string) => `<p class="icons" aria-label="${label.replace(/"/g, '&quot;')}">${a.icons.map(i => i.svg.replace(/<svg\b([^>]*)>/i, (_w, attrs: string) => `<svg class="icon"${attrs.replace(/\s(?:width|height|class|role|aria-label)\s*=\s*"[^"]*"/g, '')} width="24" height="24" role="img" aria-label="${i.name.replace(/-/g, ' ')}" data-icon="${i.name}" data-icon-set="${a.set.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}">`)).join('')}</p>`

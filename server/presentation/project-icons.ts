import { facts, setList } from '../interview/brand'
import type { Doc } from '../interview/brand'
import { SETS, licenceFile, specimenSvg } from '../icons/library'
import type { Measured, Specimen } from '../icons/library'
import type { Store } from '../utils/store'
import type { OwnAssets } from './project-own-icons'

// What the pages and the folder hold of a library icon set: the specimens that were copied, with the licence text the set
// came with. Both are kept at the moment the owner chooses the set, so a later change of the set upstream changes nothing here.
export interface IconAssets { set: string, spdx: string | null, specimens: Specimen[], licenceName: string, licenceText: string }
export interface TemplateLink { file: string, label: string, format: string }
export interface Assets { logo?: string, icons?: IconAssets, own?: OwnAssets, templates?: TemplateLink[] }

export const setNamed = (name: string) => SETS.find(s => s.name.toLowerCase() === name.trim().toLowerCase())

export interface StoredSet { prefix: string, set: string, spdx: string | null, specimens: Specimen[], measured: Measured, from: string, licenceText: string | null }

export function storedSet(store: Store, projectId: string, prefix: string): StoredSet | undefined {
  const file = store.getFile(projectId, 'icon-set', prefix)
  if (!file) return undefined
  const text = file.data.toString('utf8')
  return { prefix, set: String(file.meta.set), spdx: (file.meta.spdx as string | null) ?? null, specimens: file.meta.specimens as Specimen[], measured: file.meta.measured as Measured, from: String(file.meta.from), licenceText: text.length ? text : null }
}

// The library set of the book, when it is open and its files are held. A licensed set, or one without its licence text,
// is named in the pages but never copied.
export function iconAssets(store: Store, projectId: string, doc: Doc): IconAssets | undefined {
  const item = facts(doc).icons.find(i => i.source !== 'custom' && i.licence === 'open')
  const known = item && setNamed(item.set)
  const stored = known && storedSet(store, projectId, known.prefix)
  if (!stored || !stored.licenceText || !stored.specimens.length) return undefined
  return { set: item.set, spdx: stored.spdx, specimens: stored.specimens, licenceName: licenceFile(item.set), licenceText: stored.licenceText }
}

export const specimenRow = (a: IconAssets, label: string) => `<p class="icons" aria-label="${label.replace(/"/g, '&quot;')}">${a.specimens.map(s => specimenSvg(s, a.set)).join('')}</p>`

// The `icons` list of the book with the library set replaced by the chosen one, the others (an own set) kept.
export function setLibraryItem(doc: Doc, item: { set: string, source: string, size: string, stroke: string } | null) {
  const own = facts(doc).icons.filter(i => i.source === 'custom')
  const list: Record<string, string | undefined>[] = [...(item ? [{ set: item.set, source: item.source, licence: 'open', size: item.size, stroke: item.stroke }] : []), ...own]
  setList(doc, 'icons', list)
}

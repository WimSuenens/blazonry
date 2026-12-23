import { facts } from '../interview/brand'
import type { Doc } from '../interview/brand'
import type { Store } from '../utils/store'
import { embedFonts } from './fonts'
import type { StoredFont } from './fonts'

// The fonts of a project as the pages and the bundle use them: the brand book says which fonts there are, the store
// holds the files the owner added, and `embedFonts` says which of them go into a file and why the others do not.
export const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'font'

export function storedFont(store: Store, projectId: string, role: string): StoredFont | undefined {
  const wrapped = store.getFile(projectId, 'font-woff2', role)
  if (!wrapped) return undefined
  const weight = wrapped.meta.weight as [number, number] | undefined
  return { woff2: wrapped.data, weight: weight ?? [400, 400], licenceText: store.getFile(projectId, 'font-licence', role)?.data.toString('utf8') }
}

export function fontsOf(store: Store, projectId: string, doc: Doc) {
  return embedFonts(facts(doc).fonts, role => storedFont(store, projectId, role))
}

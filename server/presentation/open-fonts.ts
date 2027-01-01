import { lookupsOff } from '../icons/library'
import { MAX_FONT_BYTES, fontTypeOf } from './fonts'
import { slug } from './project-fonts'

// The letters of an open font to look at while the owner chooses, before there is a file. They come from Fontsource
// through jsDelivr, where the icon sets come from too: the name of the font is all that leaves the machine, and the
// browser of the owner only talks to this server. They are for the screen of the app: what goes into a presentation or a
// folder is still the file the owner adds, with its licence text.
export type Weight = 400 | 600
// A font without the weight asked for is shown in the nearest one it has.
const NEAREST: Record<Weight, number[]> = { 600: [600, 700, 500, 400], 400: [400, 300, 500] }
const KEPT = 60

type Fetch = (url: string, init?: { signal?: AbortSignal }) => Promise<{ ok: boolean, status: number, arrayBuffer: () => Promise<ArrayBuffer> }>

// `null`: Fontsource does not have it. An answer that says nothing, such as a network that fails, is not kept.
const cache = new Map<string, Buffer | null>()
export const forgetFonts = () => cache.clear()
function keep(key: string, font: Buffer | null) {
  if (cache.size >= KEPT) cache.delete(cache.keys().next().value!)
  cache.set(key, font)
  return font
}

export async function openFont(family: string, weight: Weight, fetchImpl: Fetch = globalThis.fetch as unknown as Fetch): Promise<Buffer | null> {
  // Only a-z, 0-9 and hyphens reach the address.
  const id = slug(family)
  const key = `${id} ${weight}`
  const kept = cache.get(key)
  if (kept !== undefined) return kept
  if (lookupsOff()) return null
  try {
    for (const w of NEAREST[weight]) {
      const res = await fetchImpl(`https://cdn.jsdelivr.net/npm/@fontsource/${id}/files/${id}-latin-${w}-normal.woff2`, { signal: AbortSignal.timeout(10_000) })
      if (res.status === 404) continue
      if (!res.ok) return null
      const font = Buffer.from(await res.arrayBuffer())
      return font.length <= MAX_FONT_BYTES && fontTypeOf(font) === 'woff2' ? keep(key, font) : null
    }
  } catch {
    return null
  }
  return keep(key, null)
}

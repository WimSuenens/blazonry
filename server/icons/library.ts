import fs from 'node:fs'
import path from 'node:path'

// Library icon sets: measuring the stroke and the licence of an Iconify set, and the specimens and licence text that travel
// with the files. This is `scripts/icon-stroke.mjs` and `scripts/icon-specimens.mjs` of the branding plugin, as functions,
// with parity tests. Only three sets are offered, each drawn as an outline with a measurable stroke; Phosphor and Material
// Symbols are filled shapes, which a stroke width cannot describe.

export const OPEN_LICENCES = ['MIT', 'ISC', 'Apache-2.0', 'CC0-1.0']
export const SETS = [
  { name: 'Heroicons', prefix: 'heroicons', source: 'https://github.com/tailwindlabs/heroicons' },
  { name: 'Lucide', prefix: 'lucide', source: 'https://github.com/lucide-icons/lucide' },
  { name: 'Tabler', prefix: 'tabler', source: 'https://github.com/tabler/tabler-icons' }
] as const
export type SetPrefix = (typeof SETS)[number]['prefix']

interface IconBody { body: string, width?: number, height?: number }
export interface IconifySet {
  icons?: Record<string, IconBody>
  width?: number
  height?: number
  info?: { name?: string, height?: number, license?: { spdx?: string, title?: string, url?: string } }
}

export interface Measured { name: string | null, spdx: string | null, licence: 'open' | 'licensed' | null, grid: number, total: number, filled: number, strokes: { px: number, icons: number }[] }

// The stroke widths a set draws with, in px on a 24 px grid, how many icons use each, and how many are filled only.
export function measure(set: IconifySet): Measured {
  const grid = Number(set.height ?? set.info?.height ?? 24) || 24
  const counts = new Map<number, number>()
  let filled = 0
  let total = 0
  for (const icon of Object.values(set.icons ?? {})) {
    total++
    const widths = [...String(icon.body ?? '').matchAll(/stroke-width="([\d.]+)"/g)].map(m => Number(m[1]))
    if (!widths.length) {
      filled++
      continue
    }
    const px = Math.round(((Math.max(...widths) * 24) / (Number(icon.height ?? set.height ?? grid) || grid)) * 100) / 100
    counts.set(px, (counts.get(px) ?? 0) + 1)
  }
  const strokes = [...counts].map(([px, icons]) => ({ px, icons })).sort((a, b) => b.icons - a.icons || a.px - b.px)
  const spdx = set.info?.license?.spdx ?? null
  return { name: set.info?.name ?? null, spdx, licence: spdx ? (OPEN_LICENCES.includes(spdx) ? 'open' : 'licensed') : null, grid, total, filled, strokes }
}

type Fetch = (url: string, init?: { signal?: AbortSignal }) => Promise<{ ok: boolean, status: number, json: () => Promise<unknown>, text: () => Promise<string> }>
export interface LoadOptions { dir?: string, offline?: boolean, fetchImpl?: Fetch }
export class NotMeasured extends Error {}
// BLAZONRY_NO_LOOKUPS=true: an installation that may not call out. A set that is not installed is then not measured, and no licence text is fetched.
export const lookupsOff = () => process.env.BLAZONRY_NO_LOOKUPS === 'true'

const cache = new Map<string, IconifySet>()
const MAX_BYTES = 12_000_000

async function getJson(url: string, fetchImpl: Fetch) {
  const res = await fetchImpl(url, { signal: AbortSignal.timeout(30_000) })
  if (!res.ok) throw new NotMeasured(res.status === 404 ? 'the set is not on jsDelivr' : `jsDelivr answered ${res.status}`)
  return res.json()
}

// The set from the installed package, else from jsDelivr (the set's name is all that leaves the machine). A prefix outside
// SETS is refused here, so the address is never built from anything a person typed.
export async function loadSet(prefix: string, { dir = process.cwd(), offline = false, fetchImpl = globalThis.fetch as unknown as Fetch }: LoadOptions = {}): Promise<{ set: IconifySet, from: 'local package' | 'jsDelivr' }> {
  if (!SETS.some(s => s.prefix === prefix)) throw new NotMeasured(`${prefix} is not one of the sets offered`)
  const local = path.join(dir, 'node_modules', '@iconify-json', prefix, 'icons.json')
  if (fs.existsSync(local)) {
    const set = JSON.parse(fs.readFileSync(local, 'utf8')) as IconifySet
    const info = path.join(path.dirname(local), 'info.json')
    if (!set.info && fs.existsSync(info)) set.info = JSON.parse(fs.readFileSync(info, 'utf8'))
    return { set, from: 'local package' }
  }
  const cached = cache.get(prefix)
  if (cached) return { set: cached, from: 'jsDelivr' }
  if (offline || lookupsOff()) throw new NotMeasured(`@iconify-json/${prefix} is not installed here, and a lookup is not allowed`)
  let set: IconifySet
  try {
    set = (await getJson(`https://cdn.jsdelivr.net/npm/@iconify-json/${prefix}/icons.json`, fetchImpl)) as IconifySet
    if (JSON.stringify(set).length > MAX_BYTES) throw new NotMeasured('the set is larger than expected')
    if (!set.info) {
      try {
        set.info = (await getJson(`https://cdn.jsdelivr.net/npm/@iconify-json/${prefix}/info.json`, fetchImpl)) as IconifySet['info']
      } catch {
        // The licence stays unknown, and the page says so.
      }
    }
  } catch (error) {
    if (error instanceof NotMeasured) throw error
    throw new NotMeasured(`jsDelivr could not be reached (${(error as Error).message})`)
  }
  cache.set(prefix, set)
  return { set, from: 'jsDelivr' }
}
export const forgetSets = () => cache.clear()

// Concepts an interface needs, and the names a set may give them. The first name a set has is the one shown.
const CONCEPTS: string[][] = [['home', 'house'], ['magnifying-glass', 'search'], ['user'], ['cog-6-tooth', 'settings'], ['envelope', 'mail'], ['calendar'], ['check-circle', 'circle-check'], ['arrow-right'], ['heart'], ['bell'], ['trash', 'trash-2'], ['pencil']]

export function specimenNames(set: IconifySet): string[] {
  return CONCEPTS.flatMap(names => names.find(n => set.icons?.[n]) ?? []).slice(0, 8)
}

export const slug = (set: string) => set.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
export const licenceFile = (set: string) => `LICENSE-${slug(set)}.txt`

export interface Specimen { name: string, w: number, h: number, body: string }
export function specimensOf(set: IconifySet, names = specimenNames(set)): Specimen[] {
  return names.flatMap((name) => {
    const icon = set.icons?.[name]
    return icon ? [{ name, w: icon.width ?? set.width ?? 24, h: icon.height ?? set.height ?? 24, body: icon.body }] : []
  })
}

const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
export const specimenSvg = (s: Specimen, setName: string) => `<svg class="icon" viewBox="0 0 ${s.w} ${s.h}" width="24" height="24" role="img" aria-label="${esc(s.name)}" data-icon="${esc(s.name)}" data-icon-set="${esc(setName)}">${s.body}</svg>`

// The set's own LICENSE file, from the repository its info names, through jsDelivr.
export async function licenceText(info: IconifySet['info'], { fetchImpl = globalThis.fetch as unknown as Fetch }: { fetchImpl?: Fetch } = {}): Promise<string> {
  const url = info?.license?.url ?? ''
  if (lookupsOff()) throw new NotMeasured('lookups are switched off here')
  const m = url.match(/^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/blob\/([\w.-]+)\/([\w./-]+)$/)
  if (!m) throw new NotMeasured(`the licence text cannot be fetched${url ? `: copy it from ${url}` : ': the set names no licence file'}`)
  let text: string
  try {
    const res = await fetchImpl(`https://cdn.jsdelivr.net/gh/${m[1]}/${m[2]}@${m[3]}/${m[4]}`, { signal: AbortSignal.timeout(30_000) })
    if (!res.ok) throw new NotMeasured(`jsDelivr answered ${res.status} for the licence text: copy it from ${url}`)
    text = (await res.text()).trim()
  } catch (error) {
    if (error instanceof NotMeasured) throw error
    throw new NotMeasured(`the licence text could not be fetched: copy it from ${url}`)
  }
  return `${info?.name ?? ''} icons, licence ${info?.license?.spdx ?? info?.license?.title}. Copied from ${url}\n\n${text}\n`
}

// The stroke the Imagery decisions name, when one does: a number of px next to the word stroke (or its Dutch and French
// words). A decision that names none leaves the measured stroke unchallenged.
export function decidedStroke(texts: string[]): number | null {
  const word = '(?:stroke|line width|lijndikte|lijn|trait|épaisseur)'
  for (const t of texts) {
    const m = t.match(new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*px[ -]${word}`, 'i')) ?? t.match(new RegExp(`${word}[^.\\d]{0,24}?(\\d+(?:[.,]\\d+)?)\\s*px`, 'i'))
    if (m) return Number(m[1]!.replace(',', '.'))
  }
  return null
}

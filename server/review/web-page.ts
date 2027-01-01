// A page of a website, read for a review: its words, and the colours and typefaces its style sheets put on it. Each sheet
// goes through the same guard as the page, so a page cannot make this server read inside its own network. Nothing of the
// page is kept; the review quotes it.
import { PageError, readPage } from '../context/fetch-page'
import type { PageOptions } from '../context/fetch-page'
import { parsePage } from './html'
import { importsOf, styleOf } from './styles'

export const MAX_SHEETS = 60
const MAX_ALL = 8_000_000 // characters of all sheets together
const AT_ONCE = 6
const MAX_TIME = 20_000
const FEWEST_WORDS = 20

export interface WebPage {
  // Without what stands after ? and #: that part can hold a code that is somebody's own.
  address: string
  cut: boolean // the address had such a part
  title: string
  language: string
  home: boolean
  lines: string[]
  colours: { hex: string, uses: number }[]
  unread: number // declarations with a colour in a notation that is not worked out
  fonts: string[]
  sheets: { found: number, read: number }
  partly: boolean // the page or a sheet was larger than the limit
}

export function keptAddress(url: string): { address: string, cut: boolean } {
  const u = new URL(url)
  return { address: `${u.origin}${u.pathname}`, cut: u.search !== '' }
}
// A home page has no path, or only a language.
export const isHome = (url: string) => /^\/([a-z]{2}(-[a-z]{2})?\/?)?(index\.\w+|home\/?)?$/i.test(new URL(url).pathname)

export async function readWebPage(address: string, options: PageOptions = {}): Promise<WebPage> {
  const limits = { ...options, signal: options.signal ?? AbortSignal.timeout(MAX_TIME) }
  const page = await readPage(address, limits)
  const parsed = parsePage(page.body)
  if (parsed.lines.slice([parsed.title, parsed.description].filter(Boolean).length).join(' ').split(/\s+/).filter(Boolean).length < FEWEST_WORDS) throw new PageError('There is hardly any text on that page. A page that builds its text with JavaScript cannot be read. Paste the text instead.')

  let base = page.url
  if (parsed.base && URL.canParse(parsed.base, page.url)) base = new URL(parsed.base, page.url).toString()
  let found = 0
  let read = 0
  let partly = page.partly
  let size = 0
  let busy = 0
  const waiting: (() => void)[] = []
  const inTurn = async <T>(work: () => Promise<T>): Promise<T> => {
    if (busy >= AT_ONCE) await new Promise<void>(resolve => waiting.push(resolve))
    busy++
    try {
      return await work()
    } finally {
      busy--
      waiting.shift()?.()
    }
  }
  // A linked sheet with the sheets it imports before it, one level deep.
  const fetched = async (href: string, from: string, deep: boolean): Promise<string[]> => {
    if (!URL.canParse(href, from)) return []
    const url = new URL(href, from)
    if (url.protocol === 'data:') return []
    if (++found > MAX_SHEETS) return []
    try {
      const sheet = await inTurn(async () => (size > MAX_ALL ? null : readPage(url.toString(), { ...limits, style: true })))
      if (!sheet) return []
      size += sheet.body.length
      read++
      partly ||= sheet.partly
      return [...(deep ? (await Promise.all(importsOf(sheet.body).map(i => fetched(i, sheet.url, false)))).flat() : []), sheet.body]
    } catch {
      return []
    }
  }
  const sheets = await Promise.all(parsed.sheets.map(async s => ('href' in s ? fetched(s.href, base, true) : [...(await Promise.all(importsOf(s.css).map(i => fetched(i, base, false)))).flat(), s.css])))
  const style = styleOf(sheets.flat(), parsed.inline, parsed.names)
  const byUse = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1])
  return {
    ...keptAddress(page.url),
    title: parsed.title,
    language: parsed.language,
    home: isHome(page.url),
    lines: parsed.lines,
    colours: byUse(style.colours).map(([hex, uses]) => ({ hex, uses })),
    unread: style.unread,
    fonts: byUse(style.fonts).map(([family]) => family),
    sheets: { found, read },
    partly
  }
}

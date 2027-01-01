// Reading a web page for the owner. Blazonry runs on the owner's own server, so an address the owner types must never
// make it read something inside that network (a database, a cloud metadata service, another machine): every address a
// name resolves to is checked when the connection is made, each redirect is checked again, and only ports 80 and 443
// are used. `BLAZONRY_CONTEXT_ALLOW_PRIVATE=true` lifts the check for an installation that wants to read an intranet site.
import dns from 'node:dns'
import { BlockList, isIP } from 'node:net'
import http from 'node:http'
import https from 'node:https'

export class PageError extends Error {}

const blocked = new BlockList()
for (const [net, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 3]
] as const) blocked.addSubnet(net, bits, 'ipv4')
for (const [net, bits] of [
  ['::', 128], ['::1', 128], ['64:ff9b::', 96], ['100::', 64], ['2001:db8::', 32], ['2002::', 16], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8]
] as const) blocked.addSubnet(net, bits, 'ipv6')

// Whether an address is one on the public internet.
export function isPublicAddress(address: string): boolean {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address)
  const ip = mapped ? mapped[1]! : address
  const family = isIP(ip)
  if (family === 0) return false
  return !blocked.check(ip, family === 4 ? 'ipv4' : 'ipv6')
}

export interface PageOptions {
  // Replaces the whole policy (the address check and the port rule): for tests that need a server on a local port.
  // Judges the address a hop connects to. Default: public addresses only (all of them, unless the installation allows private ones).
  isPublic?: (address: string, url: URL) => boolean
  timeoutMs?: number
  maxBytes?: number
  maxRedirects?: number
  // Ends the whole request, however slowly the site answers.
  signal?: AbortSignal
  // A style sheet instead of a page.
  style?: boolean
}

const refused = new PageError('Blazonry does not read addresses inside a private network.')

function allowed(url: URL, isPublic: NonNullable<PageOptions['isPublic']>, ports: boolean) {
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new PageError('That is not a web address. Use one that starts with http:// or https://.')
  if (url.username || url.password) throw new PageError('An address with a user name or password is not read.')
  const open = !ports || process.env.BLAZONRY_CONTEXT_ALLOW_PRIVATE === 'true'
  const port = url.port || (url.protocol === 'https:' ? '443' : '80')
  if (!open && port !== '80' && port !== '443') throw new PageError('Only addresses on the usual web ports (80 and 443) are read.')
  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (isIP(host) && !isPublic(host, url)) throw refused
}

// One request. The name is resolved here, and every address it gives must pass, so a name that points inside the
// network is stopped at the connection, not only before it.
function once(url: URL, isPublic: NonNullable<PageOptions['isPublic']>, options: Required<Pick<PageOptions, 'timeoutMs' | 'maxBytes'>> & Pick<PageOptions, 'signal' | 'style'>) {
  return new Promise<{ status: number, location: string | null, type: string, body: string, partly: boolean }>((resolve, reject) => {
    const lookup = ((hostname: string, lookupOptions: dns.LookupOptions, done: (...args: unknown[]) => void) => {
      dns.lookup(hostname, { all: true, verbatim: true }, (error, addresses) => {
        if (error) return done(error)
        if (!addresses.length || addresses.some(a => !isPublic(a.address, url))) return done(refused)
        if (lookupOptions.all) return done(null, addresses)
        done(null, addresses[0]!.address, addresses[0]!.family)
      })
    }) as unknown as typeof dns.lookup
    const client = url.protocol === 'https:' ? https : http
    const request = client.request(url, { method: 'GET', lookup, signal: options.signal, headers: { 'user-agent': 'Blazonry/1.0 (+https://github.com/WimSuenens/blazonry)', 'accept': options.style ? 'text/css' : 'text/html,application/xhtml+xml,text/plain;q=0.8' } }, (response) => {
      const status = response.statusCode ?? 0
      const location = (response.headers.location as string | undefined) ?? null
      const type = String(response.headers['content-type'] ?? '')
      if (status >= 300 && status < 400) {
        response.resume()
        return resolve({ status, location, type, body: '', partly: false })
      }
      if (status >= 400) {
        response.resume()
        return reject(new PageError(`The site answered with an error (${status}).`))
      }
      if (!(options.style ? /^text\/css/i : /^(text\/html|application\/xhtml\+xml|text\/plain)/i).test(type)) {
        response.resume()
        return reject(new PageError('That address is not a web page.'))
      }
      const charset = /charset=["']?([\w-]+)/i.exec(type)?.[1] ?? 'utf-8'
      const chunks: Buffer[] = []
      let size = 0
      response.on('data', (chunk: Buffer) => {
        size += chunk.length
        chunks.push(chunk)
        // A page larger than the limit is read as far as the limit.
        if (size >= options.maxBytes) response.destroy()
      })
      const finish = () => {
        let decoder: TextDecoder
        try {
          decoder = new TextDecoder(charset)
        } catch {
          decoder = new TextDecoder('utf-8')
        }
        resolve({ status, location: null, type, body: decoder.decode(Buffer.concat(chunks).subarray(0, options.maxBytes)), partly: size > options.maxBytes || !response.complete })
      }
      response.on('end', finish)
      response.on('close', finish)
    })
    request.setTimeout(options.timeoutMs, () => request.destroy(new PageError('The site did not answer in time.')))
    request.on('error', (error) => {
      if (error instanceof PageError) return reject(error)
      if (options.signal?.aborted) return reject(new PageError('The site did not answer in time.'))
      reject((error as { cause?: unknown }).cause === refused || error === refused ? refused : new PageError(`The site could not be reached (${(error as NodeJS.ErrnoException).code ?? 'network error'}).`))
    })
    request.end()
  })
}

// The page at an address, as HTML or text, following at most a few redirects, each one checked like the first.
export async function readPage(address: string, options: PageOptions = {}): Promise<{ url: string, body: string, partly: boolean }> {
  const open = process.env.BLAZONRY_CONTEXT_ALLOW_PRIVATE === 'true'
  const isPublic = options.isPublic ?? ((ip: string) => open || isPublicAddress(ip))
  const limits = { timeoutMs: options.timeoutMs ?? 8000, maxBytes: options.maxBytes ?? 1_000_000, signal: options.signal, style: options.style }
  let url: URL
  try {
    url = new URL(address.trim())
  } catch {
    throw new PageError('That is not a web address. Use one that starts with http:// or https://.')
  }
  for (let hop = 0; hop <= (options.maxRedirects ?? 3); hop++) {
    allowed(url, isPublic, !options.isPublic)
    const page = await once(url, isPublic, limits)
    if (page.location) {
      try {
        url = new URL(page.location, url)
      } catch {
        throw new PageError('The site sent us to an address that is not valid.')
      }
      continue
    }
    return { url: url.toString(), body: page.body, partly: page.partly }
  }
  throw new PageError('The site sent us around too many times.')
}

const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'', nbsp: ' ', rsquo: '\u2019', lsquo: '\u2018', rdquo: '\u201D', ldquo: '\u201C', ndash: '\u2013', mdash: '\u2014', eacute: '\u00E9', egrave: '\u00E8', euro: '\u20AC', hellip: '\u2026', laquo: '\u00AB', raquo: '\u00BB', copy: '\u00A9', middot: '\u00B7', agrave: '\u00E0', ccedil: '\u00E7', ecirc: '\u00EA', euml: '\u00EB', iuml: '\u00EF', ugrave: '\u00F9' }
export const decode = (text: string) => text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
  if (name[0] === '#') {
    const code = name[1]!.toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10)
    return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : ' '
  }
  return entities[name.toLowerCase()] ?? whole
})
const flat = (html: string) => decode(html.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim()

// What a person would read on a page: its title, its description, its headings and its text, capped. Not a summary:
// the owner reads it and edits it before the interviewer sees it.
export function extractPage(html: string, cap = 3000): { title: string, extract: string } {
  const clean = html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|noscript|svg|template|head)\b[\s\S]*?<\/\1>/gi, ' ')
  const title = flat(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? '')
  const meta = (name: string) => {
    for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
      if (new RegExp(`(?:name|property)=["']${name}["']`, 'i').test(tag)) return decode(/content=["']([^"']*)["']/i.exec(tag)?.[1] ?? '').trim()
    }
    return ''
  }
  const description = meta('description') || meta('og:description')
  const headings = [...clean.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi)].map(m => flat(m[1]!)).filter(Boolean).slice(0, 12)
  const body = flat(clean.replace(/<\/(p|div|li|section|article|br|tr|h\d)>/gi, ' $& '))
  const parts = [title, description, headings.length ? `Headings: ${headings.join(' | ')}` : '', body].filter(Boolean)
  const extract = parts.join('\n\n').slice(0, cap).trim()
  return { title, extract }
}

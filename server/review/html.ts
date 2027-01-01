// A web page as text a visitor reads, and as the names that style rules can point at. Not a browser: nothing runs, and a
// page that builds itself with JavaScript is as good as empty here.
import { decode } from '../context/fetch-page'
import type { OnPage } from './styles'

interface Node { tag: string, attrs: Record<string, string>, children: (Node | string)[], parent: Node | null }

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'])
const RAW = new Set(['script', 'style', 'textarea', 'title', 'noscript', 'template', 'iframe', 'xmp'])
// Left out of the text and out of the names: not shown, or a picture of its own.
const UNSEEN = new Set(['script', 'noscript', 'template', 'iframe', 'svg', 'canvas', 'object', 'audio', 'video', 'textarea', 'select', 'datalist', 'style', 'link', 'meta', 'title', 'base', 'param', 'source', 'track'])
const INLINE = new Set(['a', 'abbr', 'b', 'bdi', 'bdo', 'cite', 'code', 'data', 'del', 'dfn', 'em', 'font', 'i', 'ins', 'kbd', 'label', 'mark', 'q', 's', 'samp', 'small', 'span', 'strong', 'sub', 'sup', 'time', 'u', 'var', 'wbr', 'img', 'picture', 'input'])
// An element that closes an open one of the same kind by itself, up to the element that holds them.
const CLOSES: Record<string, { tags: string[], within: string[] }> = {
  li: { tags: ['li'], within: ['ul', 'ol', 'menu'] }, dt: { tags: ['dt', 'dd'], within: ['dl'] }, dd: { tags: ['dt', 'dd'], within: ['dl'] },
  tr: { tags: ['tr', 'td', 'th'], within: ['table'] }, td: { tags: ['td', 'th'], within: ['tr', 'table'] }, th: { tags: ['td', 'th'], within: ['tr', 'table'] }
}
const MAX_DEPTH = 400

function attributes(text: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const m of text.matchAll(/([^\s=/"'>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) out[m[1]!.toLowerCase()] ??= decode(m[2] ?? m[3] ?? m[4] ?? '')
  return out
}

function parse(html: string): Node {
  const root: Node = { tag: '', attrs: {}, children: [], parent: null }
  let at = root
  let depth = 0
  const up = (to: Node) => {
    while (at !== to && at.parent) {
      at = at.parent
      depth--
    }
  }
  const lower = html.toLowerCase()
  let i = 0
  while (i < html.length) {
    const open = html.indexOf('<', i)
    if (open < 0 || open > i) at.children.push(html.slice(i, open < 0 ? undefined : open))
    if (open < 0) break
    if (html.startsWith('<!--', open)) {
      const end = html.indexOf('-->', open + 4)
      i = end < 0 ? html.length : end + 3
      continue
    }
    const next = html[open + 1] ?? ''
    if (!/[a-z/!?]/i.test(next)) {
      at.children.push('<')
      i = open + 1
      continue
    }
    // The end of the tag, past any > inside a quoted attribute.
    let end = open + 1
    let quote = ''
    for (; end < html.length; end++) {
      const c = html[end]!
      if (quote) quote = c === quote ? '' : quote
      else if ((c === '"' || c === '\'') && html[end - 1] === '=') quote = c
      else if (c === '>') break
    }
    const inside = html.slice(open + 1, end)
    i = end + 1
    const name = /^\/?([a-z][^\s/>]*)/i.exec(inside)?.[1]?.toLowerCase()
    if (!name) continue
    if (inside[0] === '/') {
      let found: Node | null = at
      while (found && found.tag !== name) found = found.parent
      if (found?.parent) up(found.parent)
      continue
    }
    const closes = CLOSES[name]
    if (closes) {
      let found: Node | null = at
      while (found && !closes.tags.includes(found.tag) && !closes.within.includes(found.tag)) found = found.parent
      if (found?.parent && closes.tags.includes(found.tag)) up(found.parent)
    } else if (at.tag === 'p' && !INLINE.has(name) && !VOID.has(name) && !RAW.has(name) && at.parent) up(at.parent)
    const node: Node = { tag: name, attrs: attributes(inside.slice(name.length)), children: [], parent: at }
    at.children.push(node)
    if (VOID.has(name)) continue
    if (RAW.has(name)) {
      const close = lower.indexOf(`</${name}`, i)
      node.children.push(html.slice(i, close < 0 ? undefined : close))
      const after = close < 0 ? -1 : html.indexOf('>', close)
      i = after < 0 ? html.length : after + 1
    } else if (depth < MAX_DEPTH) {
      at = node
      depth++
    }
  }
  return root
}

// Every element inside, in the order of the page. With a stack of its own: a page can be very deep and very long at once.
function* walk(node: Node): Generator<Node> {
  const waiting = [node]
  for (let at = waiting.pop(); at; at = waiting.pop()) {
    if (at !== node) yield at
    for (let i = at.children.length - 1; i >= 0; i--) {
      const child = at.children[i]!
      if (typeof child !== 'string') waiting.push(child)
    }
  }
}
// The text inside, no further than `most` characters.
function textOf(node: Node, most = 100_000): string {
  let text = ''
  for (const child of node.children) {
    if (text.length > most) break
    text += typeof child === 'string' ? decode(child.slice(0, most)) : textOf(child, most - text.length)
  }
  return text
}
const flat = (s: string) => s.replace(/\s+/g, ' ').trim()

const COOKIE = /cookie|consent|gdpr|avg-|onetrust|didomi|cmplz|iubenda|usercentrics|privacy-?(banner|notice|popup)/i
const CHOICE = /accept|akkoord|weiger|toestaan|toestem|reject|refus|autoris|agree|voorkeur|préférence|preference|instellingen|paramètres|settings/i
const LONGEST_NOTICE = 8000
// A notice that asks about cookies: it is named so, it is short, it offers the choice, and it does not hold the page.
function isNotice(node: Node): boolean {
  if (['html', 'body', 'main', 'article'].includes(node.tag) || !COOKIE.test(`${node.attrs.id ?? ''} ${node.attrs.class ?? ''} ${node.attrs['aria-label'] ?? ''}`)) return false
  const raw = textOf(node, LONGEST_NOTICE)
  const text = flat(raw)
  return raw.length <= LONGEST_NOTICE && /cookie/i.test(text) && CHOICE.test(text) && ![...walk(node)].some(n => n.tag === 'main' || n.tag === 'h1')
}
const isHidden = (node: Node) => UNSEEN.has(node.tag) || 'hidden' in node.attrs || (node.tag === 'input' && node.attrs.type === 'hidden') || /(display\s*:\s*none|visibility\s*:\s*hidden)/i.test(node.attrs.style ?? '') || isNotice(node)

export interface Parsed {
  title: string
  description: string
  language: string
  base: string
  // What a visitor reads, a line per block: the title and the description, the main part, and then the rest.
  lines: string[]
  names: OnPage
  // Style blocks as text and linked sheets by address, in the order of the page.
  sheets: ({ css: string } | { href: string })[]
  inline: string[]
}

export function parsePage(html: string): Parsed {
  const root = parse(html)
  const names: OnPage = { tags: new Set(['html', 'body']), classes: new Set(), ids: new Set() }
  const inline: string[] = []
  const sheets: Parsed['sheets'] = []
  let title = ''
  let description = ''
  let base = ''
  for (const node of walk(root)) {
    const { tag, attrs } = node
    if (tag === 'title' && !title && node.parent?.tag !== 'svg') title = flat(textOf(node))
    if (tag === 'meta' && !description && /^(og:)?description$/i.test(attrs.name ?? attrs.property ?? '')) description = flat(attrs.content ?? '')
    if (tag === 'base' && !base) base = attrs.href ?? ''
    if (/\bprint\b/i.test(attrs.media ?? '') && !/screen|all/i.test(attrs.media!)) continue
    if (tag === 'style') sheets.push({ css: node.children.filter(c => typeof c === 'string').join('') })
    if (tag === 'link' && /(^|\s)stylesheet(\s|$)/i.test(attrs.rel ?? '') && !/alternate/i.test(attrs.rel!) && attrs.href && !('disabled' in attrs)) sheets.push({ href: attrs.href })
  }

  const main: string[] = []
  const rest: string[] = []
  let line = ''
  let out = rest
  const end = () => {
    if (flat(line)) out.push(flat(line))
    line = ''
  }
  const read = (node: Node) => {
    for (const child of node.children) {
      if (typeof child === 'string') {
        line += decode(child)
        continue
      }
      if (isHidden(child)) continue
      names.tags.add(child.tag)
      for (const c of (child.attrs.class ?? '').split(/\s+/).filter(Boolean)) names.classes.add(c)
      if (child.attrs.id) names.ids.add(child.attrs.id)
      if (child.attrs.style) inline.push(child.attrs.style)
      for (const old of ['bgcolor', 'color']) if (child.attrs[old]) inline.push(`color:${child.attrs[old]}`)
      if (child.attrs.face) inline.push(`font-family:${child.attrs.face}`)
      if (child.tag === 'head') continue
      // Links beside each other are a menu; a link inside a sentence is part of it.
      const alone = child.tag === 'a' && !node.children.some(c => typeof c === 'string' && flat(c))
      const block = alone || !INLINE.has(child.tag)
      const before = out
      if (block) end()
      if (child.tag === 'main' || child.attrs.role === 'main') out = main
      read(child)
      if (block) end()
      out = before
    }
  }
  read(root)
  end()
  const language = ([...walk(root)].find(n => n.tag === 'html')?.attrs.lang ?? '').toLowerCase().split(/[-_]/)[0]!
  return { title, description, language: /^[a-z]{2,3}$/.test(language) ? language : '', base, lines: [title, description, ...main, ...rest].filter(Boolean), names, sheets, inline }
}

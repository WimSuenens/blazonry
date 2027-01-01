// Which colours and typefaces the style sheets of a page put on that page. A sheet holds much that a page never uses, so a
// rule counts only when its elements, classes and ids are all somewhere on the page. That is close, not exact: how they sit
// inside each other, and which rule wins in the end, only a browser knows.
import { coloursIn } from './colour'

export interface OnPage { tags: Set<string>, classes: Set<string>, ids: Set<string> }
interface Declaration { selector: string, prop: string, value: string, dark: boolean }

// The end of the block, string or brackets that open at `from`, so that a brace inside a string does not count.
function skip(css: string, from: number): number {
  const open = css[from]!
  if (open === '"' || open === '\'') {
    for (let i = from + 1; i < css.length; i++) {
      if (css[i] === '\\') i++
      else if (css[i] === open) return i + 1
    }
    return css.length
  }
  let depth = 0
  for (let i = from; i < css.length; i++) {
    const c = css[i]!
    if (c === '\\') i++
    else if (c === '"' || c === '\'') i = skip(css, i) - 1
    else if (c === '{' || c === '(') depth++
    else if ((c === '}' || c === ')') && --depth === 0) return i + 1
  }
  return css.length
}

// The statements of a block: `a: b` declarations, and blocks with what stands before them.
function* statements(css: string): Generator<{ head: string, block: string | null }> {
  let start = 0
  for (let i = 0; i < css.length; i++) {
    const c = css[i]!
    if (c === '\\') i++
    else if (c === '"' || c === '\'' || c === '(') i = skip(css, i) - 1
    else if (c === ';' || c === '}') {
      yield { head: css.slice(start, i).trim(), block: null }
      start = i + 1
    } else if (c === '{') {
      const end = skip(css, i)
      yield { head: css.slice(start, i).trim(), block: css.slice(i + 1, css[end - 1] === '}' ? end - 1 : end) }
      start = end
      i = end - 1
    }
  }
  yield { head: css.slice(start).trim(), block: null }
}

// Nobody writes a colour or a font longer than this; a page that does would keep the server busy for nothing.
const LONGEST = 2000

const withoutComments = (css: string) => css.replace(/\/\*[\s\S]*?(\*\/|$)/g, ' ').replace(/<!--|-->/g, ' ')

function commas(text: string): string[] {
  const out: string[] = []
  let start = 0
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '(' || text[i] === '"' || text[i] === '\'') i = skip(text, i) - 1
    else if (text[i] === ',') {
      out.push(text.slice(start, i))
      start = i + 1
    }
  }
  return [...out, text.slice(start)].map(s => s.trim()).filter(Boolean)
}

// Whether every element, class and id that one selector names is on the page. What a selector says with :not() or a state
// such as :hover asks for nothing extra.
export function fits(selector: string, page: OnPage): boolean {
  if (selector.length > 500) return false
  // An escaped character is part of a name (Tailwind: .md\:flex, .bg-\[\#f00\]), so it is set apart first.
  const apart = (code: number) => String.fromCodePoint(0xF0000 + Math.min(code, 0xFFFF))
  let plain = selector.replace(/\\(?:([0-9a-f]{1,6})\s?|(.))/gi, (_, h: string | undefined, c: string) => apart(h ? parseInt(h, 16) : c.charCodeAt(0)))
  plain = plain.replace(/\[[^\]]*\]/g, '')
  for (let i = 0; i < 4 && /::?[\w-]+\([^()]*\)/.test(plain); i++) plain = plain.replace(/::?[\w-]+\([^()]*\)/g, '')
  plain = plain.replace(/::?[\w-]+/g, '')
  const name = '((?:[\\w-]|[^\\0-\\x7F])+)'
  const clean = (s: string) => s.replace(/[\u{F0000}-\u{FFFFF}]/gu, c => String.fromCharCode(c.codePointAt(0)! - 0xF0000))
  for (const m of plain.matchAll(new RegExp(`\\.${name}`, 'gu'))) if (!page.classes.has(clean(m[1]!))) return false
  for (const m of plain.matchAll(new RegExp(`#${name}`, 'gu'))) if (!page.ids.has(clean(m[1]!))) return false
  const tags = plain.replace(new RegExp(`[.#]${name}`, 'gu'), ' ')
  return [...tags.matchAll(/[a-z][\w-]*/gi)].every(m => page.tags.has(m[0].toLowerCase()))
}

// The addresses a sheet asks for with @import, and its rules.
export const importsOf = (css: string): string[] => [...withoutComments(css).slice(0, 50_000).matchAll(/@import\s{1,9}(?:url\(\s{0,9})?["']?([^"')\s;]{1,2000})["']?\s{0,9}\)?([^;]{0,300});/gi)].filter(m => !/\bprint\b/i.test(m[2]!)).map(m => m[1]!)

function collect(css: string, page: OnPage, selector: string | null, dark: boolean, out: Declaration[], depth: number) {
  if (depth > 12) return
  for (const { head, block } of statements(css)) {
    if (block === null) {
      const colon = head.indexOf(':')
      if (selector !== null && colon > 0 && head.length < LONGEST && !head.startsWith('@')) out.push({ selector, prop: head.slice(0, colon).trim().toLowerCase(), value: head.slice(colon + 1).replace(/!\s*important/i, '').trim(), dark })
    } else if (head.startsWith('@')) {
      const [, name, rest] = /^@([\w-]+)\s*([\s\S]*)$/.exec(head) ?? []
      if (name === 'media' ? !/\bprint\b/i.test(rest!) || /\b(screen|all)\b/i.test(rest!) : ['supports', 'layer', 'container', 'scope', 'starting-style', 'nest'].includes(name ?? '')) collect(block, page, selector, dark || /prefers-color-scheme\s*:\s*dark/i.test(rest!), out, depth + 1)
    } else {
      const own = commas(head).filter(s => fits(s, page))
      if (own.length) collect(block, page, own.join(', '), dark, out, depth + 1)
    }
  }
}

const ROOT = /^(html|body|\*|:root|:host|:where\(:root\))$/i
const keyOf = (selector: string) => {
  const parts = selector.split(', ')
  return parts.some(p => ROOT.test(p)) ? 'page' : selector
}

// The values a declaration can have once its variables are filled in, at most eight.
function filled(value: string, variables: Map<string, Map<string, string>>, depth = 0): string[] {
  const at = value.search(/\bvar\(/i)
  if (at < 0) return [value]
  if (depth > 8) return []
  const end = skip(value, at + 3)
  const [name, ...fallback] = commas(value.slice(at + 4, end - 1))
  const values = [...(variables.get(name ?? '')?.values() ?? [])]
  const options = values.length ? values : fallback.length ? [fallback.join(', ')] : []
  return options.slice(0, 6).flatMap(v => filled(value.slice(0, at) + v + value.slice(end), variables, depth + 1)).filter(v => v.length < LONGEST).slice(0, 8)
}

const COLOURED = /^(color|background(-color|-image)?|border(-[a-z]+)*|outline(-color)?|fill|stroke|stop-color|box-shadow|text-shadow|caret-color|accent-color|text-decoration(-color)?|column-rule(-color)?)$/
const NOT_COLOURED = /^border(-[a-z]+)*-(width|style|radius|spacing|collapse|image)$/
const ICONS = /icon|awesome|glyph|symbols|emoji|swiper|slick|flaticon|fontello|^fa[ -]/i
// Next.js and others rename a font when they host it: __Inter_a1b2c3, Inter Fallback, InterVariable.
const plainFont = (family: string) => family.replace(/^__/, '').replace(/_(Fallback_)?[0-9a-f]{5,}$/i, '').replace(/_/g, ' ').replace(/\s*(variable|var|fallback)$/i, '').trim()

function leadingFont(prop: string, value: string): string | null {
  const list = prop === 'font' ? /(?:^|\s)(?:\d*\.?\d+(?:px|r?em|%|pt|vw|ch|ex)|(?:xx?-)?(?:small|large)|medium|smaller|larger|(?:calc|clamp|min|max)\(.*\))(?:\s*\/\s*[\w.%]+)?\s+(.+)$/i.exec(value)?.[1] : value
  const first = commas(list ?? '')[0]?.replace(/^["']|["']$/g, '').trim()
  return !first || /^(inherit|initial|unset|revert(-layer)?)$/i.test(first) ? null : first
}

export interface Style { colours: Map<string, number>, unread: number, fonts: Map<string, number> }

// `inline` are the values of style attributes. Sheets come in the order of the page, because a later one wins.
export function styleOf(sheets: string[], inline: string[], page: OnPage): Style {
  const all: Declaration[] = []
  for (const css of sheets) collect(withoutComments(css), page, null, false, all, 0)
  inline.forEach((css, i) => collect(withoutComments(css), page, `style ${i}`, false, all, 0))

  const variables = new Map<string, Map<string, string>>()
  // The same property of the same selector: the last one counts.
  const last = new Map<string, Declaration>()
  for (const d of all) {
    if (d.prop.startsWith('--')) {
      const values = variables.get(d.prop) ?? new Map<string, string>()
      values.set(`${d.dark ? 'dark ' : ''}${keyOf(d.selector)}`, d.value)
      variables.set(d.prop, values)
    } else last.set(`${d.dark} ${keyOf(d.selector)} ${d.prop}`, d)
  }
  const style: Style = { colours: new Map(), unread: 0, fonts: new Map() }
  const count = (map: Map<string, number>, key: string) => map.set(key, (map.get(key) ?? 0) + 1)
  for (const d of last.values()) {
    if (COLOURED.test(d.prop) && !NOT_COLOURED.test(d.prop)) {
      const found = filled(d.value, variables).map(coloursIn)
      for (const hex of new Set(found.flatMap(f => f.hex))) count(style.colours, hex)
      if (found.some(f => f.unread)) style.unread++
    }
    if (d.prop === 'font-family' || d.prop === 'font') {
      const fonts = filled(d.value, variables).flatMap(v => leadingFont(d.prop, v) ?? [])
      for (const family of new Set(fonts.filter(f => !ICONS.test(f)).map(plainFont).filter(Boolean))) count(style.fonts, family)
    }
  }
  return style
}

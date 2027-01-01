// A brand book is `branding/brand.md` (format 1): front matter, then the sections. This file reads and writes that
// format without loss: what is read is written back byte for byte, whatever the book holds besides decisions.
// No database and no framework in here, so the same code serves the routes, the interviewer and the tests.

export const HEADINGS = ['Purpose', 'Audience', 'Positioning', 'Personality and tone', 'Core message', 'Rules', 'Naming', 'Logo', 'Colour', 'Type', 'Imagery', 'Changes'] as const
export type Heading = typeof HEADINGS[number]
export type Status = 'draft' | 'approved'
export const SECTIONS = HEADINGS.slice(0, -1) as unknown as Exclude<Heading, 'Changes'>[]

// A line of a section: a decision (parsed) or anything else (kept as it was written).
export type Line = { d: number, s: Status, t: string } | { x: string }
export interface Section { heading: string, pad?: string, lines: Line[] } // pad: spaces after the heading, kept as written
export interface Doc {
  front: string[] // the lines between the two --- lines, as written
  preamble: string[] // the lines between the front matter and the first ## heading
  sections: Section[]
  trailing: boolean // the file ends with a newline
}
export interface Issue { line: number, message: string }

const STATUSES = ['draft', 'approved']
const LICENCES = ['open', 'licensed', 'system']
const FALLBACKS = ['serif', 'sans-serif', 'monospace', 'system-ui', 'cursive', 'fantasy']
const SCALARS = ['format', 'status', 'version', 'language', 'name', 'logo_status']
const LISTS: Record<string, { required: string[], optional: string[] }> = {
  colours: { required: ['role', 'name', 'hex'], optional: [] },
  fonts: { required: ['role', 'family', 'licence'], optional: ['file', 'fallback'] },
  logo: { required: ['variant', 'path'], optional: [] }
}
const DECISION = /^- D(\d+) \[(draft|approved)\] (\S.*)$/
const CHANGE = /^- v(\d+) \((\d{4}-\d{2}-\d{2})\): (\S.*)$/

// ---- reading and writing the text -------------------------------------------------------------------------------

export function parseDoc(text: string): { doc: Doc, issues: Issue[] } {
  const issues: Issue[] = []
  const trailing = text.endsWith('\n')
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  if (trailing) lines.pop()
  const end = lines[0] === '---' ? lines.indexOf('---', 1) : -1
  if (end < 0) {
    issues.push({ line: 1, message: 'the file must start with a front matter between two --- lines' })
    return { doc: { front: [], preamble: lines, sections: [], trailing }, issues }
  }
  const doc: Doc = { front: lines.slice(1, end), preamble: [], sections: [], trailing }
  let current: Section | null = null
  lines.slice(end + 1).forEach((raw, i) => {
    const n = end + 2 + i
    const heading = raw.match(/^## (.+?)\s*$/)
    if (heading) {
      const name = raw.slice(3).trimEnd()
      current = { heading: name, lines: [], ...(name.length < raw.length - 3 ? { pad: raw.slice(3 + name.length) } : {}) }
      doc.sections.push(current)
      return
    }
    if (/^- D\d/.test(raw)) {
      const d = raw.match(DECISION)
      if (!d) issues.push({ line: n, message: 'malformed decision line; expected: - D<n> [draft|approved] <text>' })
      else if (current) current.lines.push({ d: Number(d[1]), s: d[2] as Status, t: d[3]! })
      else issues.push({ line: n, message: `decision D${d[1]} is not under one of the ${HEADINGS.length - 1} sections above Changes` })
      return
    }
    if (current) current.lines.push({ x: raw })
    else doc.preamble.push(raw)
  })
  return { doc, issues }
}

export function serializeDoc(doc: Doc): string {
  const out = ['---', ...doc.front, '---', ...doc.preamble]
  for (const section of doc.sections) {
    out.push(`## ${section.heading}${section.pad ?? ''}`)
    for (const line of section.lines) out.push('d' in line ? `- D${line.d} [${line.s}] ${line.t}` : line.x)
  }
  return out.join('\n') + (doc.trailing ? '\n' : '')
}

// ---- the front matter -------------------------------------------------------------------------------------------

type Item = Record<string, string> & { _line: number }
interface Front { scalars: Record<string, string>, lists: Record<string, Item[]>, unknown: string[] }

function unquote(v: string) {
  const t = v.trim()
  return t.length >= 2 && t.startsWith('"') && t.endsWith('"') ? t.slice(1, -1).replace(/\\"/g, '"') : t
}
const quote = (v: string) => (/^[\s"#]|[\s]$|^$/.test(v) || v.includes(': ') ? `"${v.replace(/"/g, '\\"')}"` : v)

function readFront(lines: string[], issues: Issue[]): Front {
  const front: Front = { scalars: {}, lists: {}, unknown: [] }
  let list: string | null = null
  let item: Item | null = null
  lines.forEach((raw, i) => {
    const n = i + 2
    if (raw.trim() === '' || raw.trim().startsWith('#')) return
    let m: RegExpMatchArray | null
    if ((m = raw.match(/^([a-z_]+):(?:\s+(.*))?$/))) {
      list = null
      item = null
      if (m[2] === undefined || m[2] === '') {
        front.lists[m[1]!] = []
        list = m[1]!
      } else front.scalars[m[1]!] = unquote(m[2])
    } else if (list && (m = raw.match(/^ {2}- ([a-z_]+):\s*(.*)$/))) {
      item = { _line: n, [m[1]!]: unquote(m[2]!) } as Item
      front.lists[list]!.push(item)
    } else if (list && item && (m = raw.match(/^ {4}([a-z_]+):\s*(.*)$/))) {
      item[m[1]!] = unquote(m[2]!)
    } else issues.push({ line: n, message: 'front matter line is outside the supported subset' })
  })
  return front
}

export interface Colour { role: string, name: string, hex: string }
export interface Font { role: string, family: string, licence: string, file?: string, fallback?: string }

export function facts(doc: Doc) {
  const f = readFront(doc.front, [])
  const items = <T>(key: string) => (f.lists[key] ?? []).map(({ _line, ...rest }) => rest as unknown as T)
  return {
    name: f.scalars.name ?? '',
    language: f.scalars.language ?? '',
    status: (f.scalars.status ?? 'draft') as Status,
    version: Number(f.scalars.version ?? 1),
    logoStatus: f.scalars.logo_status,
    colours: items<Colour>('colours'),
    fonts: items<Font>('fonts'),
    logo: items<{ variant: string, path: string }>('logo'),
    icons: items<{ set: string, source: string, licence: string, size?: string, stroke?: string }>('icons')
  }
}

// Set one scalar key: replace its line, or add it after the last scalar line.
export function setScalar(doc: Doc, key: string, value: string) {
  const line = `${key}: ${quote(value)}`
  const at = doc.front.findIndex(l => l.startsWith(`${key}:`))
  if (at >= 0) {
    doc.front[at] = line
    return
  }
  let last = -1
  doc.front.forEach((l, i) => {
    if (/^[a-z_]+: /.test(l)) last = i
  })
  doc.front.splice(last + 1, 0, line)
}

// Replace a list key with these items, keeping the order of the other keys. An empty list removes the key.
export function setList(doc: Doc, key: string, items: Record<string, string | undefined>[]) {
  const start = doc.front.findIndex(l => l === `${key}:`)
  if (start >= 0) {
    let stop = start + 1
    while (stop < doc.front.length && /^ {2,}\S/.test(doc.front[stop]!)) stop++
    doc.front.splice(start, stop - start)
  }
  if (!items.length) return
  const lines = [`${key}:`]
  for (const item of items) {
    Object.entries(item).filter(([, v]) => v !== undefined).forEach(([k, v], i) => lines.push(`${i === 0 ? '  - ' : '    '}${k}: ${quote(v!)}`))
  }
  const at = start >= 0 ? start : doc.front.length
  doc.front.splice(at, 0, ...lines)
}

// ---- the checks of the format, with the line numbers of the file ------------------------------------------------

export function checkText(text: string): { issues: Issue[], warnings: Issue[], doc: Doc } {
  const { doc, issues } = parseDoc(text)
  const warnings: Issue[] = []
  if (doc.front.length === 0 && issues.length) return { issues, warnings, doc }
  const err = (line: number, message: string) => issues.push({ line, message })
  const warn = (line: number, message: string) => warnings.push({ line, message })
  const f = readFront(doc.front, issues)

  for (const k of ['format', 'status', 'version', 'language', 'name']) if (typeof f.scalars[k] !== 'string' || f.scalars[k] === '') err(1, `front matter key "${k}" is missing`)
  if (f.scalars.format !== undefined && f.scalars.format !== '1') err(1, `format must be 1, not "${f.scalars.format}"`)
  if (f.scalars.status !== undefined && !STATUSES.includes(f.scalars.status)) err(1, `status must be draft or approved, not "${f.scalars.status}"`)
  if (f.scalars.version !== undefined && !/^[1-9]\d*$/.test(f.scalars.version)) err(1, `version must be a whole number of at least 1, not "${f.scalars.version}"`)
  if (f.scalars.language && !/^[a-z]{2,3}(-[A-Za-z0-9]+)*$/.test(f.scalars.language)) err(1, `language must be a code like nl or pt-BR, not "${f.scalars.language}"`)
  for (const k of Object.keys(f.scalars)) {
    if (!SCALARS.includes(k)) warn(1, `unknown front matter key "${k}" is ignored`)
    if (k in LISTS) err(1, `"${k}" must be a list`)
  }
  for (const [key, items] of Object.entries(f.lists)) {
    const rule = LISTS[key]
    if (!rule) {
      warn(1, `unknown front matter key "${key}" is ignored`)
      continue
    }
    const seen = new Set<string>()
    for (const it of items) {
      for (const r of rule.required) if (!it[r]) err(it._line, `${key} item is missing "${r}"`)
      for (const k of Object.keys(it)) if (k !== '_line' && !rule.required.includes(k) && !rule.optional.includes(k)) warn(it._line, `unknown key "${k}" in ${key} item is ignored`)
      const id = it.role ?? it.variant
      if (id) {
        if (seen.has(id)) err(it._line, `${key} has "${id}" twice`)
        seen.add(id)
      }
      if (key === 'colours' && it.hex && !/^#[0-9A-Fa-f]{6}$/.test(it.hex)) err(it._line, `hex must be #RRGGBB, not "${it.hex}"`)
      if (key === 'fonts' && it.licence && !LICENCES.includes(it.licence)) err(it._line, `licence must be open, licensed or system, not "${it.licence}"`)
      if (key === 'fonts' && it.fallback && !FALLBACKS.includes(it.fallback)) err(it._line, `fallback must be one of ${FALLBACKS.join(', ')}, not "${it.fallback}"`)
    }
  }
  const colours = f.lists.colours ?? []
  if (colours.length) for (const role of ['background', 'text']) if (!colours.some(c => c.role === role)) err(1, `colours needs a "${role}" role`)
  if ((f.lists.logo ?? []).length && !['concept', 'final'].includes(f.scalars.logo_status ?? '')) err(1, 'logo_status must be concept or final when logo has an item')
  if (f.scalars.logo_status !== undefined && !['concept', 'final'].includes(f.scalars.logo_status)) err(1, `logo_status must be concept or final, not "${f.scalars.logo_status}"`)

  // The body: line numbers count from the top of the file.
  const decisions: { n: number, s: Status, line: number }[] = []
  const changes: { version: number, line: number }[] = []
  const known: string[] = []
  const seenNumbers = new Set<number>()
  let line = doc.front.length + 3
  doc.preamble.forEach(() => line++)
  for (const section of doc.sections) {
    const n = line
    line++
    const isKnown = (HEADINGS as readonly string[]).includes(section.heading)
    if (isKnown) {
      if (known.includes(section.heading)) err(n, `heading "${section.heading}" appears twice`)
      known.push(section.heading)
    } else warn(n, `extra heading "${section.heading}" is ignored`)
    for (const l of section.lines) {
      if ('d' in l) {
        if (!isKnown || section.heading === 'Changes') err(line, `decision D${l.d} is not under one of the ${HEADINGS.length - 1} sections above Changes`)
        if (seenNumbers.has(l.d)) err(line, `decision D${l.d} appears twice`)
        seenNumbers.add(l.d)
        decisions.push({ n: l.d, s: l.s, line })
      } else if (/^- v\d/.test(l.x)) {
        const c = l.x.match(CHANGE)
        if (!c) err(line, 'malformed change line; expected: - v<n> (<YYYY-MM-DD>): <text>')
        else if (section.heading !== 'Changes') err(line, 'a change line belongs under the Changes heading')
        else changes.push({ version: Number(c[1]), line })
      }
      line++
    }
  }
  for (const h of HEADINGS) if (!known.includes(h)) err(1, `heading "## ${h}" is missing`)
  if (known.join('|') !== HEADINGS.filter(h => known.includes(h)).join('|')) err(1, `headings are out of order; the order is ${HEADINGS.join(', ')}`)

  const above = doc.sections.filter(s => (HEADINGS as readonly string[]).includes(s.heading) && s.heading !== 'Changes')
  const empty = above.filter(s => !s.lines.some(l => 'd' in l)).map(s => s.heading)
  const allApproved = decisions.length > 0 && decisions.every(d => d.s === 'approved') && empty.length === 0
  if (f.scalars.status === 'approved') {
    for (const d of decisions.filter(d => d.s === 'draft')) err(d.line, `status is approved but D${d.n} is draft`)
    for (const h of empty) err(1, `status is approved but "${h}" has no decision`)
    if (decisions.length === 0) err(1, 'status is approved but there is no decision')
  }
  if (f.scalars.status === 'draft' && allApproved) err(1, 'every decision is approved, so status must be approved')
  if (f.scalars.status === 'draft') for (const h of empty) warn(1, `"${h}" has no decision yet`)
  // The first version has no change line: the lines start at v2 and rise.
  let previous = 1
  for (const c of changes) {
    if (c.version <= previous) err(c.line, `change v${c.version} does not increase (the last was v${previous})`)
    previous = Math.max(previous, c.version)
  }
  const v = Number(f.scalars.version)
  if (v > 1 && (changes.length === 0 || changes.at(-1)!.version !== v)) err(1, `version is ${v}, so the last line under Changes must be v${v}`)
  issues.sort((a, b) => a.line - b.line)
  return { issues, warnings, doc }
}

// ---- making and changing a book ---------------------------------------------------------------------------------

export function skeleton(name: string, language: string): Doc {
  return {
    front: ['format: 1', 'status: draft', 'version: 1', `language: ${language}`, `name: ${quote(name)}`],
    preamble: ['', `# ${name}`, ''],
    sections: HEADINGS.map((heading, i) => ({ heading, lines: i < HEADINGS.length - 1 ? [{ x: '' }] : [] })),
    trailing: true
  }
}

export const decisionsOf = (doc: Doc) => doc.sections.flatMap(s => s.lines.flatMap(l => ('d' in l ? [{ n: l.d, status: l.s, text: l.t, section: s.heading }] : [])))
export const highestNumber = (doc: Doc) => decisionsOf(doc).reduce((max, d) => Math.max(max, d.n), 0)

// Draft while any decision is a draft or a section is empty, approved otherwise: the front matter mirrors the lines.
export function syncStatus(doc: Doc) {
  const above = doc.sections.filter(s => (SECTIONS as string[]).includes(s.heading))
  const all = decisionsOf(doc).filter(d => d.section !== 'Changes')
  const approved = above.length > 0 && above.every(s => s.lines.some(l => 'd' in l)) && all.length > 0 && all.every(d => d.status === 'approved')
  setScalar(doc, 'status', approved ? 'approved' : 'draft')
}

// A decision is one line: no line breaks, never a heading or another decision.
export function cleanText(text: string): string {
  const t = text.replace(/\s+/g, ' ').trim()
  if (!t) throw new Error('A decision cannot be empty.')
  if (t.length > 600) throw new Error('A decision is one counted line: at most 600 characters.')
  if (/^(#|- D\d|- v\d)/.test(t)) throw new Error('A decision cannot start like a heading or another line of the file.')
  if (/\[[^\]]+\]/.test(t)) throw new Error('A decision holds no placeholder in brackets. Ask the owner for the real answer.')
  return t
}

// Append a draft decision to a section, under the next free number. The number is never reused: `next` is the
// highest number ever given, kept by the caller beside the book.
export function addDecision(doc: Doc, heading: string, text: string, number: number): number {
  const section = doc.sections.find(s => s.heading === heading)
  if (!section || heading === 'Changes') throw new Error(`There is no section "${heading}" for a decision.`)
  const line: Line = { d: number, s: 'draft', t: cleanText(text) }
  // Before the blank line that ends the section, so the book keeps its look.
  let at = section.lines.length
  const blank = (l: Line | undefined) => l !== undefined && 'x' in l && l.x === ''
  while (at > 0 && blank(section.lines[at - 1])) at--
  section.lines.splice(at, 0, line)
  syncStatus(doc)
  return number
}

function find(doc: Doc, n: number) {
  for (const section of doc.sections) {
    const index = section.lines.findIndex(l => 'd' in l && l.d === n)
    if (index >= 0) return { section, index, line: section.lines[index] as { d: number, s: Status, t: string } }
  }
  throw new Error(`D${n} does not exist.`)
}

const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim()
const today = () => new Date().toISOString().slice(0, 10)

// A new version of a released file, with the line under Changes that says what happened.
function raise(doc: Doc, text: string) {
  const version = Number(facts(doc).version) + 1
  setScalar(doc, 'version', String(version))
  const changes = doc.sections.find(s => s.heading === 'Changes')!
  let at = changes.lines.length
  while (at > 0 && 'x' in changes.lines[at - 1]! && (changes.lines[at - 1] as { x: string }).x === '') at--
  changes.lines.splice(at, 0, { x: `- v${version} (${today()}): ${text}` })
}

// An approved decision changes through a new version (format: "Version and change"): it goes back to draft, and when
// the whole file was approved, `version` rises and a line under Changes says what and why. A file that is still a
// draft keeps its version: nothing was released yet.
// In the language of the book, as the rest of the file. The headings and the front matter stay English.
const HAPPENED: Record<string, { changed: string, removed: string }> = {
  en: { changed: 'changed:', removed: 'removed:' },
  nl: { changed: 'gewijzigd:', removed: 'verwijderd:' },
  fr: { changed: 'modifiée :', removed: 'supprimée :' }
}
function reopen(doc: Doc, n: number, what: 'changed' | 'removed', why: string | undefined) {
  const reason = oneLine(why ?? '')
  if (!reason) throw new Error(`D${n} is approved. Say why it ${what === 'changed' ? 'changes' : 'goes'}: that line goes under Changes.`)
  if (reason.length > 300) throw new Error('The reason is at most 300 characters.')
  if (facts(doc).status !== 'approved') return
  const said = HAPPENED[facts(doc).language.slice(0, 2).toLowerCase()] ?? HAPPENED.en!
  raise(doc, `D${n} ${said[what]} ${reason}`)
}

// The whole book in another language: one step, one version and one line under Changes. A translation can shift what a
// line means, so a line that reads differently is a draft again.
export function translateDoc(doc: Doc, language: string, texts: Map<number, string>, why: string) {
  const changed = decisionsOf(doc).flatMap((d) => {
    const text = texts.get(d.n)
    return text !== undefined && cleanText(text) !== d.text ? [{ line: find(doc, d.n).line, text: cleanText(text) }] : []
  })
  if (facts(doc).status === 'approved' && changed.length) raise(doc, oneLine(why))
  for (const { line, text } of changed) {
    line.t = text
    line.s = 'draft'
  }
  setScalar(doc, 'language', language)
  syncStatus(doc)
}

export function editDecision(doc: Doc, n: number, text: string, why?: string) {
  const { line } = find(doc, n)
  const clean = cleanText(text)
  if (line.s === 'approved') {
    reopen(doc, n, 'changed', why)
    line.s = 'draft'
  }
  line.t = clean
  syncStatus(doc)
}

export function removeDecision(doc: Doc, n: number, why?: string) {
  const { section, index, line } = find(doc, n)
  if (line.s === 'approved') reopen(doc, n, 'removed', why)
  section.lines.splice(index, 1)
  syncStatus(doc)
}

// Approval is the owner's word, one decision at a time or every draft at once. The front matter follows.
export function approveDecisions(doc: Doc, numbers: number[] | 'all'): number[] {
  const done: number[] = []
  for (const section of doc.sections) {
    if (section.heading === 'Changes') continue
    for (const line of section.lines) {
      if ('d' in line && line.s === 'draft' && (numbers === 'all' || numbers.includes(line.d))) {
        line.s = 'approved'
        done.push(line.d)
      }
    }
  }
  if (numbers !== 'all') for (const n of numbers) find(doc, n)
  syncStatus(doc)
  return done
}

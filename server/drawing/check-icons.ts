import { normaliseColour } from './check-logo'

// Checks the brand's own icons (SVG). This is `scripts/check-icons.mjs` of the branding plugin, without the file reading:
// every finding is an error, an icon that fails is not saved. tests/unit/check-drawings.test.ts compares the findings with
// the plugin's when the plugin is installed.

export const MAX_ICONS = 12
const SHAPES = new Set(['path', 'circle', 'rect', 'ellipse', 'line', 'polyline', 'polygon'])
const ALLOWED = new Set(['svg', 'g', 'title', 'desc', ...SHAPES])
const INHERITED = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin']
const NEUTRAL = new Set(['none', 'transparent', 'inherit'])
const EDGE = 2 // the margin of the 24 px grid; the centre lines of every shape stay inside [2, 22]
const EPS = 0.011

type Attrs = Record<string, string>
type Point = [number, number]

function attrsOf(source: string): Attrs {
  const a: Attrs = {}
  for (const m of source.matchAll(/([a-zA-Z_:][\w:.-]*)\s*=\s*"([^"]*)"|([a-zA-Z_:][\w:.-]*)\s*=\s*'([^']*)'/g)) a[(m[1] ?? m[3])!.toLowerCase()] = (m[2] ?? m[4])!
  if (a.style) {
    for (const d of a.style.split(';')) {
      const [k, ...v] = d.split(':')
      if (k && v.length) a[k.trim().toLowerCase()] = v.join(':').trim()
    }
  }
  return a
}

const num = (v: string | undefined, d = 0) => (v === undefined || v === '' ? d : Number.parseFloat(v))

function arcPoints(x1: number, y1: number, rx: number, ry: number, phi: number, fa: number, fs: number, x2: number, y2: number): Point[] {
  if (!rx || !ry) return [[x2, y2]]
  rx = Math.abs(rx)
  ry = Math.abs(ry)
  const p = (phi * Math.PI) / 180
  const c = Math.cos(p)
  const s = Math.sin(p)
  const dx = (x1 - x2) / 2
  const dy = (y1 - y2) / 2
  const x1p = c * dx + s * dy
  const y1p = -s * dx + c * dy
  const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry)
  if (lam > 1) {
    rx *= Math.sqrt(lam)
    ry *= Math.sqrt(lam)
  }
  const sign = fa === fs ? -1 : 1
  const top = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p
  const coef = sign * Math.sqrt(Math.max(0, top / (rx * rx * y1p * y1p + ry * ry * x1p * x1p)))
  const cxp = (coef * rx * y1p) / ry
  const cyp = (-coef * ry * x1p) / rx
  const cx = c * cxp - s * cyp + (x1 + x2) / 2
  const cy = s * cxp + c * cyp + (y1 + y2) / 2
  const ang = (ux: number, uy: number, vx: number, vy: number) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)
  const t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry)
  let dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry)
  if (!fs && dt > 0) dt -= 2 * Math.PI
  if (fs && dt < 0) dt += 2 * Math.PI
  const out: Point[] = []
  for (let i = 1; i <= 24; i++) {
    const t = t1 + (dt * i) / 24
    out.push([cx + rx * Math.cos(t) * c - ry * Math.sin(t) * s, cy + rx * Math.cos(t) * s + ry * Math.sin(t) * c])
  }
  return out
}

// The points a path touches: end points, Bezier control points (a hull that may overshoot a little) and sampled arcs.
export function pathPoints(d: string): Point[] {
  const tokens = [...d.matchAll(/([MmLlHhVvCcSsQqTtAaZz])|(-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)/g)].map(m => m[1] ?? Number(m[2]))
  const pts: Point[] = []
  let i = 0
  let cmd = ''
  let x = 0
  let y = 0
  let sx = 0
  let sy = 0
  const next = () => tokens[i++]
  const isNum = () => typeof tokens[i] === 'number'
  while (i < tokens.length) {
    if (typeof tokens[i] === 'string') cmd = next() as string
    else if (!cmd) break
    const rel = cmd === cmd.toLowerCase()
    const C = cmd.toUpperCase()
    if (C === 'Z') {
      x = sx
      y = sy
      continue
    }
    const take = (n: number): number[] | null => {
      const v: number[] = []
      for (let k = 0; k < n; k++) {
        if (!isNum()) return null
        v.push(next() as number)
      }
      return v
    }
    if (C === 'M' || C === 'L' || C === 'T') {
      const v = take(2)
      if (!v) break
      x = rel ? x + v[0]! : v[0]!
      y = rel ? y + v[1]! : v[1]!
      pts.push([x, y])
      if (C === 'M') {
        sx = x
        sy = y
        cmd = rel ? 'l' : 'L'
      }
    } else if (C === 'H') {
      const v = take(1)
      if (!v) break
      x = rel ? x + v[0]! : v[0]!
      pts.push([x, y])
    } else if (C === 'V') {
      const v = take(1)
      if (!v) break
      y = rel ? y + v[0]! : v[0]!
      pts.push([x, y])
    } else if (C === 'C') {
      const v = take(6)
      if (!v) break
      for (let k = 0; k < 6; k += 2) pts.push([rel ? x + v[k]! : v[k]!, rel ? y + v[k + 1]! : v[k + 1]!])
      x = rel ? x + v[4]! : v[4]!
      y = rel ? y + v[5]! : v[5]!
    } else if (C === 'S' || C === 'Q') {
      const v = take(4)
      if (!v) break
      for (let k = 0; k < 4; k += 2) pts.push([rel ? x + v[k]! : v[k]!, rel ? y + v[k + 1]! : v[k + 1]!])
      x = rel ? x + v[2]! : v[2]!
      y = rel ? y + v[3]! : v[3]!
    } else if (C === 'A') {
      const v = take(7)
      if (!v) break
      const nx = rel ? x + v[5]! : v[5]!
      const ny = rel ? y + v[6]! : v[6]!
      pts.push(...arcPoints(x, y, v[0]!, v[1]!, v[2]!, v[3]!, v[4]!, nx, ny))
      x = nx
      y = ny
    } else break
  }
  return pts
}

function shapePoints(tag: string, a: Attrs): Point[] {
  if (tag === 'path') return pathPoints(a.d ?? '')
  if (tag === 'circle') {
    const r = num(a.r)
    const cx = num(a.cx)
    const cy = num(a.cy)
    return [[cx - r, cy - r], [cx + r, cy + r]]
  }
  if (tag === 'ellipse') {
    const rx = num(a.rx)
    const ry = num(a.ry)
    const cx = num(a.cx)
    const cy = num(a.cy)
    return [[cx - rx, cy - ry], [cx + rx, cy + ry]]
  }
  if (tag === 'rect') {
    const x = num(a.x)
    const y = num(a.y)
    return [[x, y], [x + num(a.width), y + num(a.height)]]
  }
  if (tag === 'line') return [[num(a.x1), num(a.y1)], [num(a.x2), num(a.y2)]]
  const nums = (a.points ?? '').trim().split(/[\s,]+/).filter(Boolean).map(Number)
  const out: Point[] = []
  for (let k = 0; k + 1 < nums.length; k += 2) out.push([nums[k]!, nums[k + 1]!])
  return out
}

export interface IconRules { stroke: number, palette: Set<string> }
export const rulesFor = (stroke: number, paletteHex: string[]): IconRules => ({ stroke, palette: new Set(paletteHex.map(h => h.toLowerCase())) })

// The problems of one icon, and the line cap and join its shapes use.
export function checkIcon(svg: string, rules: IconRules): { problems: string[], caps: string[], joins: string[] } {
  const problems: string[] = []
  const root = svg.match(/<svg\b[^>]*>/i)
  if (!root) return { problems: ['the file has no <svg> element'], caps: [], joins: [] }
  const rootAttrs = attrsOf(root[0])
  if (!/^0[\s,]+0[\s,]+24[\s,]+24$/.test((rootAttrs.viewbox ?? '').trim())) problems.push(`viewBox must be 0 0 24 24, not "${rootAttrs.viewbox ?? 'missing'}"`)
  if (/<script\b/i.test(svg) || /\son[a-z]+\s*=/i.test(svg) || /<foreignObject\b/i.test(svg)) problems.push('the icon holds a script, an event handler or a foreignObject')
  if (/(?:href|xlink:href)\s*=\s*["']/i.test(svg) || /url\(/i.test(svg) || /@import/i.test(svg)) problems.push('the icon points at another resource (href or url())')
  if (/<style\b/i.test(svg) || /\sclass\s*=/i.test(svg)) problems.push('a <style> element or a class makes the icon depend on page CSS: use attributes')
  if (/<text\b/i.test(svg)) problems.push('the icon holds <text>: draw the letters as paths')
  if (/<image\b/i.test(svg) || /data:image\//i.test(svg)) problems.push('the icon holds a raster image')

  const caps = new Set<string>()
  const joins = new Set<string>()
  const colours = new Set<string>()
  const stack: Attrs[] = [{}]
  let shapes = 0
  for (const m of svg.matchAll(/<(\/?)([a-zA-Z][\w:-]*)([^>]*?)(\/?)>/g)) {
    const [, closing, rawTag, body, selfClose] = m as unknown as [string, string, string, string, string]
    const tag = rawTag.toLowerCase()
    if (closing) {
      if (stack.length > 1) stack.pop()
      continue
    }
    if (!ALLOWED.has(tag)) {
      problems.push(`<${tag}> is not allowed: use path, circle, rect, ellipse, line, polyline, polygon and g`)
      if (!selfClose) stack.push(stack.at(-1)!)
      continue
    }
    const a = attrsOf(body)
    if (a.transform) problems.push(`a transform on <${tag}> is not supported: apply it to the coordinates`)
    const inherited: Attrs = { ...stack.at(-1) }
    for (const k of INHERITED) if (a[k] !== undefined) inherited[k] = a[k].trim()
    if (!selfClose) stack.push(inherited)
    if (!SHAPES.has(tag)) continue
    shapes++
    const fill = normaliseColour(inherited.fill ?? 'black')
    const stroke = normaliseColour(inherited.stroke ?? 'none')
    if (!NEUTRAL.has(fill)) problems.push(`a <${tag}> is filled (${fill}): an outline icon has fill="none"`)
    if (NEUTRAL.has(stroke)) problems.push(`a <${tag}> has no stroke: give it a stroke of currentColor or a palette colour`)
    else {
      colours.add(stroke)
      if (stroke !== 'currentcolor' && !rules.palette.has(stroke)) problems.push(`stroke ${stroke.toUpperCase()} is not in the palette of brand.md`)
    }
    const width = Number(inherited['stroke-width'] ?? 1)
    if (!(Math.abs(width - rules.stroke) < 0.0001)) problems.push(`a <${tag}> has stroke-width ${inherited['stroke-width'] ?? '1 (the default)'}, brand.md says ${rules.stroke}`)
    caps.add(inherited['stroke-linecap'] ?? 'butt')
    joins.add(inherited['stroke-linejoin'] ?? 'miter')
    for (const [px, py] of shapePoints(tag, a)) {
      if (![px, py].every(Number.isFinite)) {
        problems.push(`a <${tag}> has coordinates that cannot be read`)
        break
      }
      if (px < EDGE - EPS || px > 24 - EDGE + EPS || py < EDGE - EPS || py > 24 - EDGE + EPS) {
        problems.push(`a <${tag}> reaches (${Math.round(px * 100) / 100}, ${Math.round(py * 100) / 100}), outside the safe area of 2 to 22`)
        break
      }
    }
  }
  if (!shapes) problems.push('the icon draws nothing')
  if (colours.size > 1) problems.push(`the icon uses ${colours.size} colours (${[...colours].join(', ')}): one colour only`)
  if (caps.size > 1) problems.push(`the icon mixes line caps (${[...caps].join(', ')})`)
  if (joins.size > 1) problems.push(`the icon mixes line joins (${[...joins].join(', ')})`)
  return { problems: [...new Set(problems)], caps: [...caps], joins: [...joins] }
}

// A set: every icon, then the set. `files` are { file: name.svg, text }. Returns { file, problem } rows.
export function checkSet(files: { file: string, text: string }[], rules: IconRules): { file: string, problem: string }[] {
  const rows: { file: string, problem: string }[] = []
  const styles = new Map<string, string>()
  if (files.length > MAX_ICONS) rows.push({ file: '(set)', problem: `a custom set has at most ${MAX_ICONS} icons, this one has ${files.length}` })
  for (const f of files) {
    const name = f.file.split('/').pop()!
    if (!/^[a-z0-9]+(-[a-z0-9]+)*\.svg$/.test(name)) rows.push({ file: name, problem: 'the file name is lower-case words joined by hyphens, like arrow-left.svg' })
    const r = checkIcon(f.text, rules)
    for (const problem of r.problems) rows.push({ file: name, problem })
    if (r.caps.length === 1 && r.joins.length === 1) styles.set(name, `${r.caps[0]}/${r.joins[0]}`)
  }
  const tally = new Map<string, number>()
  for (const s of styles.values()) tally.set(s, (tally.get(s) ?? 0) + 1)
  if (tally.size > 1) {
    const main = [...tally].sort((a, b) => b[1] - a[1])[0]![0]
    for (const [name, s] of styles) if (s !== main) rows.push({ file: name, problem: `line cap and join ${s} differ from the rest of the set (${main})` })
  }
  return rows
}

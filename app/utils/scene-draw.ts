import { typeset } from '../../server/interview/typeset'
// The pen of the first encounter: a technical drawing of a website, a van or a shop that carries the brand as far as it
// is decided. What is open is hatched, what waits for a yes or a second look has a dashed line.
import { h } from 'vue'
import type { VNode } from 'vue'
import type { Direction, Part, Place, Sheet } from './scene'
import { contrastRatio } from './contrast'
import { lineOf } from './scene'

type Child = VNode | null
type Attributes = Record<string, string | number | undefined>
type Align = 'left' | 'center' | 'right'
interface Style { font: string, weight?: number, fill?: string, align?: Align, lead?: number, middle?: boolean }
export interface Pen {
  heading: string // a CSS font stack
  weight: number
  body: string
  logo: string | null // the address of the logo file
  conflict: Part[]
  tags: boolean
  say: (key: string) => string
  open?: (part: Part) => void
}

const W = 880
const H = 540
const INK = '#1a1b22'
const WRONG = '#9e2a2b'
const SMALLEST = 15
export const GREY = { background: '#FFFFFF', text: INK, primary: '#5b5c62' }
// Each direction has its own letters until the owner decides on type.
export const DIRECTION_TYPE: Record<Direction, { heading: string, weight: number, body: string }> = {
  plain: { heading: '"Jost", sans-serif', weight: 700, body: '"Work Sans", sans-serif' },
  close: { heading: '"Gloock", serif', weight: 400, body: '"Source Serif 4", serif' },
  exact: { heading: '"IBM Plex Mono", monospace', weight: 600, body: '"IBM Plex Sans", sans-serif' }
}

let canvas: CanvasRenderingContext2D | null | undefined
// Without a browser a letter is about half its size wide: enough to test with.
function widthOf(text: string, size: number, { font, weight = 400 }: Style) {
  if (canvas === undefined) canvas = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d')
  if (!canvas) return text.length * size * 0.52
  canvas.font = `${weight} ${size}px ${font}`
  return canvas.measureText(text).width
}
function wrap(text: string, width: number, size: number, style: Style) {
  const lines: string[] = []
  for (const word of typeset(text).trim().split(/[ \t\n]+/)) {
    const next = lines.length ? `${lines.at(-1)} ${word}` : word
    if (lines.length && widthOf(next, size, style) <= width) lines[lines.length - 1] = next
    else lines.push(word)
  }
  return lines
}
// A text in a box gets smaller until it fits. One that is still too long at the smallest size is cut, with an ellipsis:
// the whole text stands under the drawing.
export function fit(text: string, width: number, height: number, size: number, style: Style, smallest = SMALLEST) {
  const lead = style.lead ?? 1.18
  for (let s = size; s >= smallest; s *= 0.94) {
    const lines = wrap(text, width, s, style)
    if (lines.length * s * lead <= height && lines.every(l => widthOf(l, s, style) <= width * 1.01)) return { size: s, lines }
  }
  const lines = wrap(text, width, smallest, style)
  const room = Math.max(1, Math.floor(height / (smallest * lead)))
  const kept = lines.slice(0, room)
  let last = kept.at(-1)!
  const tooWide = () => widthOf(`${last}…`, smallest, style) > width
  if (lines.length > room || tooWide()) {
    while (last.length > 1 && tooWide()) last = last.slice(0, -1)
    kept[kept.length - 1] = `${last.replace(/[\s,;:.]+$/, '')}…`
  }
  return { size: smallest, lines: kept }
}

const round = (v: number) => Math.round(v * 10) / 10
function text(words: string, x: number, y: number, w: number, d: number, size: number, style: Style, smallest?: number): VNode {
  const { font, weight = 400, fill = INK, align = 'left', lead = 1.18, middle } = style
  const { size: s, lines } = fit(words, w, d, size, style, smallest)
  const left = align === 'center' ? x + w / 2 : align === 'right' ? x + w : x
  const top = middle ? y + (d - lines.length * s * lead) / 2 : y
  return h('text', { 'font-family': font, 'font-weight': weight, 'font-size': round(s), fill, 'text-anchor': { left: 'start', center: 'middle', right: 'end' }[align] },
    lines.map((l, i) => h('tspan', { x: left, y: round(top + s * (0.86 + i * lead)) }, l)))
}
const HAIR = { 'stroke': INK, 'stroke-width': 1.1 }
const HEAVY = { 'stroke': INK, 'stroke-width': 1.6 }
const box = (x: number, y: number, w: number, d: number, fill = 'none', more: Attributes = {}) => h('rect', { x, y, width: w, height: d, fill, ...more })
const line = (x1: number, y1: number, x2: number, y2: number, more: Attributes = HAIR) => h('line', { x1, y1, x2, y2, ...more })
const HATCH = 'url(#scene-hatch)'
const readable = (on: string, colours: string[]) => colours.reduce((best, c) => (contrastRatio(c, on) > contrastRatio(best, on) ? c : best))

// The colours and letters as they stand now.
function look(sheet: Sheet, pen: Pen) {
  const of = (role: string) => sheet.colours.find(c => c.role === role)?.hex
  const c = sheet.colours.length ? { background: of('background') ?? '#FFFFFF', text: of('text') ?? INK, primary: of('primary') ?? of('accent') ?? of('text') ?? INK } : GREY
  return {
    c,
    on: readable(c.primary, [c.background, c.text]),
    // The main colour carries letters only where they can be read at that size.
    strong: contrastRatio(c.primary, c.background) >= 3 ? c.primary : c.text,
    heading: { font: pen.heading, weight: pen.weight } as Style,
    body: { font: pen.body } as Style
  }
}

export function surface(place: Place, sheet: Sheet, pen: Pen): VNode[] {
  const { c, on, strong, heading, body } = look(sheet, pen)
  const out: Child[] = []
  const field = sheet.direction === 'plain'
  const align: Align = sheet.direction === 'close' ? 'center' : 'left'
  const rows = sheet.direction === 'exact'
  const say = (part: Part) => sheet.parts[part]?.text ?? ''

  const tag = (part: Part, x: number, y: number) => {
    const n = sheet.parts[part]?.n
    if (!pen.tags || !n) return null
    return h('g', { 'data-tag': part, 'transform': `translate(${x} ${y})`, 'onClick': () => pen.open?.(part) }, [
      h('circle', { r: 22, fill: 'transparent' }), h('circle', { r: 14, fill: INK }),
      h('text', { 'y': 5, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 600, 'fill': '#fff', 'font-family': 'var(--font-sans)' }, String(n))
    ])
  }
  const around = (x: number, y: number, w: number, d: number, more: Attributes) => box(x - 7, y - 6, w + 14, d + 12, 'none', more)
  const slot = (part: Part, x: number, y: number, w: number, d: number, draw: (fill?: string) => VNode) => {
    const filled = sheet.parts[part]
    const status = part === 'name' && sheet.name && !filled ? 'draft' : filled?.status ?? 'open'
    if (filled?.merged) return
    const inside: Child[] = []
    if (status === 'open') {
      const label = pen.say(part)
      const style = { font: 'var(--font-sans)', fill: '#4a4b52' }
      const wide = widthOf(label, 18, { font: 'Inter' })
      inside.push(box(x, y, w, d, HATCH, { 'stroke': INK, 'stroke-width': 0.8, 'stroke-dasharray': '4 4' }), box(x + 8, y + d / 2 - 14, wide + 18, 28, '#fff'), h('text', { 'x': x + 16, 'y': y + d / 2 + 6, 'font-size': 18, 'font-family': style.font, 'fill': style.fill }, label))
    } else {
      if (status === 'review') inside.push(around(x, y, w, d, { 'fill': HATCH, 'stroke': INK, 'stroke-width': 1.4, 'stroke-dasharray': '4 4' }), box(x, y, w, d, '#fff', { opacity: 0.8 }))
      inside.push(draw(status === 'review' ? INK : undefined))
      if (status === 'draft' && filled) inside.push(around(x, y, w, d, { 'stroke': strongest(part), 'stroke-width': 1, 'stroke-dasharray': '3 5' }))
      if (pen.conflict.includes(part)) inside.push(box(x - 7, y - 6, w + 14, d + 12, 'none', { 'stroke': WRONG, 'stroke-width': 3, 'stroke-dasharray': '8 5', 'data-wrong': '' }), box(x - 7, y - 6, w + 14, d + 12, 'none', { 'stroke': '#fff', 'stroke-width': 3, 'stroke-dasharray': '5 8', 'stroke-dashoffset': 5 }))
      inside.push(tag(part, x - 20, y + 14))
    }
    out.push(h('g', { 'key': `${part}-${status}-${filled?.n ?? ''}`, 'data-slot': part, 'data-status': status }, inside))
  }
  // A dashed line on the coloured field takes the colour of the letters there.
  const strongest = (part: Part) => (field && place === 'site' && (part === 'line' || part === 'name') ? on : INK)
  const words = (part: Part, x: number, y: number, w: number, d: number, size: number, style: Style, value = say(part)) =>
    slot(part, x, y, w, d, fill => text(value, x, y, w, d, size, fill ? { ...style, fill } : style))
  const mark = (x: number, y: number, w: number, d: number, fill: string, plate = false) => {
    if (pen.logo) {
      const at = align === 'center' ? 'xMidYMid' : 'xMinYMid'
      // The file has its own colours, made for the background of the brand.
      out.push(h('g', { 'data-slot': 'name', 'data-status': sheet.parts.logo?.status ?? 'approved' }, [plate ? box(x - 10, y - 8, Math.min(w, 220) + 20, d + 16, c.background) : null, h('image', { href: pen.logo, x, y, width: plate ? Math.min(w, 220) : w, height: d, preserveAspectRatio: `${at} meet` }), tag('logo', x - 24, y + d / 2)]))
    } else {
      slot('name', x, y, w, d, review => text(sheet.name ?? '', x, y, w, d, d * 0.86, { ...heading, fill: review ?? fill, align, middle: true, lead: 1.1 }))
    }
  }
  const button = (x: number, y: number, w: number, d: number, fill: string, letters: string, more: Attributes = {}) =>
    out.push(box(x, y, w, d, fill, more), text(pen.say(`contact.${sheet.direction ?? 'none'}`), x + 8, y, w - 16, d, 17, { ...body, fill: letters, align: 'center', middle: true }))
  const thin = { 'stroke': c.text, 'stroke-width': 1 }

  if (place === 'site') {
    out.push(box(0, 0, W, H, c.background, HAIR), line(0, 34, W, 34), box(70, 9, 330, 17, '#fff', { 'stroke': INK, 'stroke-width': 0.8 }), ...[18, 34, 50].map(x => h('circle', { cx: x, cy: 17, r: 4.5, fill: 'none', ...HAIR })))
    if (field) out.push(box(0, 34, 500, H - 34, c.primary))
    if (align === 'center') out.push(line(40, 118, W - 40, 118, thin))
    if (rows) out.push(...[118, 318, 398, 470].map(y => line(40, y, W - 40, y, thin)), line(560, 118, 560, 470, thin))
    mark(align === 'center' ? 290 : 40, 58, 300, 40, field ? on : strong, field)
    if (align === 'center') {
      words('line', 130, 146, 620, 116, 62, { ...heading, fill: c.text, align, middle: true }, lineOf(say('line')))
      words('purpose', 190, 276, 500, 60, 20, { ...body, fill: c.text, align, lead: 1.35, middle: true })
      button(345, 354, 190, 44, c.primary, on, { rx: 22 })
      words('proof', 60, 426, 360, 84, 19, { ...body, fill: c.text, align, lead: 1.35, middle: true })
      words('values', 460, 426, 360, 84, 19, { ...body, fill: c.text, align, lead: 1.35, middle: true })
    } else if (rows) {
      words('line', 40, 132, 500, 172, 56, { ...heading, fill: c.text, middle: true }, lineOf(say('line')))
      words('purpose', 584, 134, 256, 168, 19, { ...body, fill: c.text, lead: 1.4 })
      words('proof', 40, 328, 500, 60, 19, { ...heading, fill: strong, middle: true })
      button(584, 334, 200, 48, c.primary, on)
      words('values', 40, 408, 800, 52, 18, { ...body, fill: c.text, middle: true })
    } else {
      words('line', 40, 140, 430, 240, 78, { ...heading, fill: field ? on : c.text, lead: 1.04 }, lineOf(say('line')))
      button(40, 440, 200, 52, field ? c.background : c.primary, field ? readable(c.background, [c.primary, c.text]) : on)
      words('purpose', 540, 72, 310, 130, 24, { ...body, fill: c.text, lead: 1.3 })
      out.push(line(540, 226, 850, 226, thin))
      words('proof', 540, 246, 310, 110, 23, { ...heading, fill: c.text, middle: true })
      out.push(line(540, 378, 850, 378, thin))
      words('values', 540, 398, 310, 112, 20, { ...body, fill: c.text, middle: true, lead: 1.3 })
    }
  }
  if (place === 'van') {
    const axis = { 'stroke': INK, 'stroke-width': 0.6, 'stroke-dasharray': '12 4 2 4' }
    const wheel = (x: number) => [h('circle', { cx: x, cy: 436, r: 52, fill: '#fff', ...HAIR }), h('circle', { cx: x, cy: 436, r: 44, fill: 'none', ...HAIR }), h('circle', { cx: x, cy: 436, r: 24, fill: 'none', ...HAIR }), line(x - 66, 436, x + 66, 436, axis), line(x, 370, x, 502, axis)]
    const d = 'M30 436 V92 Q30 70 52 70 H640 Q690 70 716 120 L752 226 Q836 240 846 300 V436 Z'
    out.push(h('path', { d, fill: c.background }))
    if (field) out.push(h('path', { d: 'M30 300 H846 V436 H30 Z', fill: c.primary }))
    if (align === 'center') out.push(line(30, 346, 846, 346, { 'stroke': c.primary, 'stroke-width': 7 }), line(30, 358, 846, 358, { 'stroke': c.primary, 'stroke-width': 2 }))
    if (rows) out.push(...[166, 262, 330].map(y => line(30, y, 612, y, thin)))
    out.push(h('path', { d, fill: 'none', ...HEAVY }), h('path', { d: 'M640 100 H676 Q694 104 704 134 L734 224 H640 Z', fill: '#fff', ...HAIR }), line(612, 72, 612, 436), line(626, 72, 626, 436), line(322, 72, 322, 90), box(640, 250, 40, 9, 'none', HAIR), ...wheel(170), ...wheel(724), line(0, 489, W, 489, HEAVY))
    mark(62, 96, 520, rows ? 56 : 66, strong)
    words('line', 62, 180, 520, 66, 42, { ...heading, fill: c.text, align, middle: true }, lineOf(say('line')))
    words('proof', 250, field ? 314 : 372, 340, field ? 106 : 54, 24, { ...heading, fill: field ? on : c.text, align, middle: true })
    if (!field) words('purpose', 62, 272, 520, 48, 19, { ...body, fill: c.text, align, middle: true })
  }
  if (place === 'shop') {
    out.push(box(60, 30, 760, 460, c.background, HEAVY), line(0, 490, W, 490, HEAVY), box(60, 30, 760, 26, '#fff', HAIR), box(60, 56, 760, 92, field ? c.primary : c.background, HAIR))
    if (align === 'center') out.push(box(72, 66, 736, 72, 'none', { 'stroke': c.primary, 'stroke-width': 2 }))
    mark(align === 'center' ? 240 : 96, 76, 400, 52, field ? on : strong, field)
    out.push(box(96, 178, 440, 270, '#fff', HAIR), box(108, 190, 416, 246, 'none', { 'stroke': INK, 'stroke-width': 0.7 }), box(584, 178, 200, 312, field ? c.primary : '#fff', HAIR), box(604, 200, 160, 190, '#fff', HAIR), h('circle', { cx: 770, cy: 420, r: 5, fill: '#fff', ...HAIR }))
    if (rows) out.push(line(108, 330, 524, 330, thin))
    const dark = readable('#FFFFFF', [c.text, INK])
    words('line', 134, 206, 366, 112, 50, { ...heading, fill: contrastRatio(strong, '#FFFFFF') >= 3 ? strong : dark, align, middle: true }, lineOf(say('line')))
    words('purpose', 134, 344, 366, 78, 20, { ...body, fill: dark, align, middle: true, lead: 1.35 })
    words('proof', 618, 214, 132, 162, 18, { ...heading, fill: dark, align, middle: true })
  }
  return out.filter(v => v !== null)
}
export const SURFACE = `-24 -2 ${W + 30} ${H + 4}`

export type Slip = 'message' | 'card' | 'bill'
export const SLIP = '-1 -1 332 172'
// Three pieces of paper, once there is a palette. A piece shows no price, number or address: nobody decided those.
export function slip(kind: Slip, sheet: Sheet, pen: Pen): VNode[] {
  const { c, on, strong, heading, body } = look(sheet, pen)
  const name = (x: number, y: number, w: number, d: number, fill: string) => text(sheet.name ?? '', x, y, w, d, d * 0.86, { ...heading, fill, middle: true })
  if (kind === 'message') {
    return [box(0, 0, 330, 170, c.background, HAIR), text(pen.say('message'), 18, 12, 294, 18, 14, { ...body, fill: c.text }, 11), line(18, 38, 312, 38, { 'stroke': c.text, 'stroke-width': 0.7 }),
      sheet.parts.complaint ? text(sheet.parts.complaint.text, 18, 48, 294, 112, 18, { ...body, fill: c.text, lead: 1.35 }, 13) : box(18, 50, 294, 104, HATCH)]
  }
  if (kind === 'card') return [box(0, 0, 330, 170, c.primary, HAIR), name(24, 24, 282, 38, on), text(lineOf(sheet.parts.line?.text ?? ''), 24, 84, 282, 62, 19, { ...body, fill: on, lead: 1.3 }, 13)]
  return [box(0, 0, 330, 170, '#fff', HAIR), box(0, 0, 330, 12, c.primary), name(18, 28, 190, 26, contrastRatio(strong, '#FFFFFF') >= 3 ? strong : INK), text(pen.say('bill'), 212, 32, 100, 18, 14, { ...body, align: 'right' }, 10),
    ...[78, 100, 122].flatMap((y, i) => [box(18, y, 150 - i * 24, 7, '#d6d3ca'), box(266, y, 46, 7, '#d6d3ca')]), line(18, 142, 312, 142, { 'stroke': INK, 'stroke-width': 0.7 }), box(246, 152, 66, 8, c.primary)]
}

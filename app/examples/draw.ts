import { h } from 'vue'
import type { VNode } from 'vue'
import type { Palette, Role } from './brands'
import { ROLES } from './brands'

// The pen of the example files. A shape is drawn as the shield is: lines in the chosen colour while it is a draft, the
// colour itself once it is approved, and an outline. The colours are the variables `--c-<role>` of ExampleStage.vue.
export type FileName = 'front' | 'tall' | 'square' | 'wide' | 'card'
export interface Scene {
  a: string
  b: string
  whole: string
  chosen: boolean
  // How many of the eleven parts are decided, and whether all are approved.
  count: number
  approved: boolean
  say: (key: string) => string
  money: (value: number) => string
}
export type Drawings = Record<FileName, (scene: Scene) => VNode>
type Attributes = Record<string, unknown>

export const rect = (x: number, y: number, w: number, d: number) => `M${x} ${y} h${w} v${d} h${-w} Z`
export const oval = (x: number, y: number, rx: number, ry = rx) => `M${x - rx} ${y} a${rx} ${ry} 0 1 0 ${2 * rx} 0 a${rx} ${ry} 0 1 0 ${-2 * rx} 0 Z`
const round = (v: number) => Math.round(v * 100) / 100
export const spokesOf = (x: number, y: number, r: number, count: number) => Array.from({ length: count }, (_, i) => {
  const [dx, dy] = [Math.cos(i * Math.PI / count) * r, Math.sin(i * Math.PI / count) * r]
  return `M${round(x - dx)} ${round(y - dy)} L${round(x + dx)} ${round(y + dy)}`
}).join('')
// Dots of no length with round ends: many stars in one path.
export const dots = (points: [number, number][]) => points.map(([x, y]) => `M${round(x)} ${round(y)}h0`).join('')
// A text that is too long for its place gets a smaller size: a letter is about 0.6 of the size wide.
export const fitted = (text: string, size: number, width: number) => Math.min(size, Math.floor(width / (text.length * 0.6) * 10) / 10)

export const group = (attributes: Attributes, children: (VNode | null)[]) => h('g', attributes, children)
export const ink = (kind: 'line' | 'thin' | 'pen' | 'mark' | 'sheet', d: string, attributes: Attributes = {}) => h('path', { 'data-ink': kind, d, ...attributes })
export function shape(tone: Role, d: string, { outline = true, ...attributes }: { outline?: boolean } & Attributes = {}) {
  return h('g', attributes, [
    tone === 'background' ? null : h('path', { d, fill: `url(#example-${tone})` }),
    h('path', { d, 'data-shape': 'solid', 'style': { fill: `var(--c-${tone})` } }),
    outline ? ink('line', d) : null
  ])
}
// `on` says what a text stands on: `lines` for a coloured field, that is hatched before it is approved.
export function text(x: number, y: number, size: number, words: string, { head, on, anchor }: { head?: boolean, on?: 'lines', anchor?: 'middle' | 'end' } = {}) {
  return h('text', { x, y, 'font-size': size, 'text-anchor': anchor, 'data-type': head ? 'head' : undefined, 'data-on': on }, words)
}
export const sheet = (width: number, height: number, children: (VNode | null)[]) => h('svg', { 'viewBox': `-1 -1 ${width + 2} ${height + 2}`, 'aria-hidden': 'true' }, children)
export const paper = (width: number, height: number) => ink('sheet', rect(0, 0, width, height))

export const tokens = (palette: Palette) => sheet(474, 192, [
  h('path', { d: rect(0, 0, 474, 192), fill: 'var(--brand-text)' }),
  ...ROLES.map((role, i) => group({}, [
    h('rect', { 'x': 22, 'y': 27 + i * 30, 'width': 15, 'height': 15, 'fill': palette[role], 'stroke': 'var(--brand-background)', 'stroke-width': 0.7 }),
    h('text', { 'x': 52, 'y': 40 + i * 30, 'font-size': 14, 'data-type': 'code' }, `--brand-${role}: ${palette[role].toLowerCase()};`)
  ]))
])

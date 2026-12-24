import type { Drawings } from './draw'
import type { Role } from './brands'
import { h } from 'vue'
import { ACCENT, GLYPHS, lettersOf } from './stars'
import { dots, fitted, group, ink, oval, paper, rect, shape, sheet, spokesOf, text } from './draw'

// Nightjar, a campsite without lamps: a night sky in which the core line is a constellation.
const wide = (c: string) => c === ' ' ? 2.6 : 'I.'.includes(c) ? 0 : c === 'J' ? 3 : 4
const unitsOf = (words: string) => lettersOf(words).filter(c => !ACCENT.test(c)).reduce((sum, c) => sum + wide(c) + 1.8, -1.8)

function constellation(words: string, y: number, size: number) {
  let next = 400 - unitsOf(words) * size / 2
  let at = next
  return lettersOf(words).map((c, i) => {
    if (!ACCENT.test(c)) {
      at = next
      next += (wide(c) + 1.8) * size
    }
    const strokes = GLYPHS[c]?.split('|').map(line => line.split(' ').map((point) => {
      const [px, py] = point.split(',').map(Number) as [number, number]
      return [at + px * size, y + py * size] as [number, number]
    }))
    if (!strokes) return null
    const animationDelay = `${i * 18}ms`
    return group({ key: i }, [
      h('path', { 'data-ink': 'trace', 'pathLength': 1, 'd': strokes.map(l => 'M' + l.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L')).join(''), 'style': { animationDelay } }),
      h('path', { 'data-ink': 'star', 'd': dots(strokes.flat()), 'style': { animationDelay, strokeWidth: c === '.' ? 7 : 5 } })
    ])
  })
}

// The same sky every time: a sequence that only looks random.
function sequence(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}
const sky = sequence(11)
const SPECKS = [1.4, 2.2, 3.2].map(width => ({ width, d: dots(Array.from({ length: 30 }, () => [sky() * 800, sky() * 270])) }))
const way = sequence(77)
const MILKY = [1, 1.8, 2.8].map(width => ({
  width,
  d: dots(Array.from({ length: 140 }, () => {
    const t = way()
    return [t * 860 - 30, 250 - t * 230 + (way() + way() + way() - 1.5) * 74]
  }))
}))
const specks = (list: typeof SPECKS) => list.map(({ width, d }) => h('path', { d, 'data-ink': 'speck', 'style': { strokeWidth: width } }))

const bird = (x: number, y: number, size: number) => group({ transform: `translate(${x} ${y}) scale(${size})` }, [
  ink('mark', 'M0 20 C8 4 26 -4 44 2 C50 -6 64 -6 70 2 L80 6 L70 10 C66 20 52 26 38 26 L-26 40 Z'),
  h('circle', { cx: 62, cy: 4, r: 2.6, fill: 'var(--ground)' }),
  h('path', { 'd': 'M8 20 C20 12 34 12 46 18 M0 27 C14 20 28 20 38 24', 'fill': 'none', 'stroke': 'var(--ground)', 'stroke-width': 1.6 })
])
const tent = (x: number, y: number, size: number, tone: Role) => {
  const door = `M${x - 20 * size} ${y} L${x} ${y - 52 * size} L${x + 20 * size} ${y}`
  return group({}, [
    shape(tone, `M${x - 62 * size} ${y} L${x} ${y - 82 * size} L${x + 62 * size} ${y} Z`),
    h('path', { 'd': `${door} Z`, 'data-ink': 'lamp' }),
    ink('line', `${door} M${x - 5 * size} ${y - 89 * size} L${x} ${y - 82 * size} L${x + 5 * size} ${y - 89 * size}`)
  ])
}
const board = (x: number, y: number, width: number, left: boolean, tone: Role, words: string, far: string) => group({}, [
  shape(tone, left ? `M${x} ${y + 19} l20 -19 h${width - 20} v38 h${20 - width} Z` : `M${x} ${y} h${width - 20} l20 19 l-20 19 h${20 - width} Z`),
  text(x + (left ? 26 : 12), y + 25, fitted(words, 15, 130), words, { head: true, on: 'lines' }),
  text(x + width - (left ? 10 : 26), y + 25, 11, far, { on: 'lines', anchor: 'end' })
])
const STARS: [number, number][] = [[70, 80], [92, 66], [112, 78], [128, 98], [160, 94], [170, 124], [138, 130]]

export const nightjar: Drawings = {
  front: ({ a, b, whole, chosen }) => {
    const size = Math.min(8.4, 640 / Math.max(unitsOf(a), unitsOf(b)))
    return sheet(800, 420, [
      shape('background', rect(0, 0, 800, 420), { outline: false }),
      group({ 'data-part': 'milky' }, specks(MILKY)),
      ...specks(SPECKS),
      ink('mark', 'M716 34 a34 34 0 1 0 34 46 a27 27 0 0 1 -34 -46 Z'),
      text(34, 62, 46, 'Nightjar', { head: true }),
      // A new key per line: another core line is another constellation, that draws itself.
      chosen ? group({ 'key': whole, 'data-part': 'sky' }, [...constellation(a, 98, size), ...constellation(b, 172, size)]) : text(400, 170, 26, whole, { anchor: 'middle' }),
      shape('text', 'M0 330 C120 270 210 300 330 312 C470 326 560 262 800 300 V420 H0 Z', { 'data-part': 'hill' }),
      tent(110, 372, 0.8, 'secondary'), tent(254, 392, 1, 'primary'), tent(416, 380, 0.9, 'highlight'), tent(566, 394, 1.05, 'primary'), tent(714, 372, 0.8, 'secondary'),
      ink('line', `M0 408 H800 ${rect(0, 0, 800, 420)}`)
    ])
  },
  tall: ({ whole, say }) => {
    const ticket = 'M0 0 H212 V196 a10 10 0 0 0 0 20 V300 H0 V216 a10 10 0 0 0 0 -20 Z'
    const line = (y: number, size: number, words: string, head = false) => text(106, y, fitted(words, size, 184), words, { head, on: 'lines', anchor: 'middle' })
    return sheet(212, 300, [
      ink('sheet', ticket), shape('primary', ticket), bird(78, 44, 1),
      line(112, 30, 'Nightjar', true), line(136, 11, say('entry')), line(176, 15, say('tent'), true),
      h('path', { 'd': 'M14 206 H198', 'fill': 'none', 'stroke': 'var(--brand-background)', 'stroke-width': 2, 'stroke-dasharray': '5 5' }),
      line(244, 12, whole), line(266, 10, say('torch'))
    ])
  },
  square: ({ say }) => sheet(238, 238, [
    paper(238, 238),
    shape('background', rect(0, 0, 238, 238)),
    shape('highlight', oval(119, 104, 90)),
    h('circle', { cx: 119, cy: 104, r: 80, fill: 'var(--ground)' }),
    ink('thin', [60, 40, 20].map(r => oval(119, 104, r)).join('') + spokesOf(119, 104, 80, 6)),
    h('path', { 'data-ink': 'trace', 'd': `M${STARS.map(p => p.join(' ')).join('L')}L128 98` }),
    h('path', { 'data-ink': 'star', 'd': dots(STARS), 'style': { strokeWidth: 7 } }),
    text(119, 222, fitted(say('sky'), 14, 210), say('sky'), { head: true, anchor: 'middle' })
  ]),
  wide: ({ say }) => sheet(366, 240, [
    shape('text', rect(176, 6, 14, 234)),
    board(70, 20, 240, false, 'primary', say('tents'), '200 m'),
    board(40, 80, 250, true, 'secondary', say('stream'), '350 m'),
    board(90, 140, 246, false, 'highlight', say('dark'), say('everywhere')),
    ink('line', 'M90 239 H290', { style: { strokeWidth: 3 } })
  ]),
  card: ({ say }) => sheet(306, 180, [
    shape('primary', 'M206 46 h26 a34 34 0 0 1 0 84 h-26 v-18 h22 a17 17 0 0 0 0 -48 h-22 Z'),
    shape('background', 'M62 20 H212 V146 a22 22 0 0 1 -22 22 H84 a22 22 0 0 1 -22 -22 Z'),
    shape('primary', rect(56, 12, 162, 12)),
    bird(112, 56, 0.9),
    text(137, 128, 28, 'Nightjar', { head: true, anchor: 'middle' }),
    text(137, 148, fitted(say('tea'), 10, 140), say('tea'), { anchor: 'middle' })
  ])
}

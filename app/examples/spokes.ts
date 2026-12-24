import type { Drawings } from './draw'
import { ROLES } from './brands'
import { fitted, group, ink, oval, paper, rect, shape, sheet, spokesOf, text } from './draw'

// Spokes, a bicycle repair shop: a street by day.
const wheel = (x: number, y: number, r: number, spokes: number) => [ink('pen', oval(x, y, r)), ink('pen', spokesOf(x, y, r, spokes), { style: { strokeWidth: 1.5 } })]
const NOTE = 'M480 246 h38 M480 260 h38 M480 274 h38 M480 288 h22'
const BIKE = 'M0 0 L48 -72 H136 L82 0 Z M82 0 L40 -90 M190 0 L128 -100 M128 -100 q24 -14 34 6 M24 -92 h34'

export const spokes: Drawings = {
  front: ({ whole }) => sheet(800, 420, [
    shape('background', rect(30, 14, 740, 396)),
    shape('primary', rect(30, 14, 740, 112)),
    ...Array.from({ length: 14 }, (_, i) => shape(i % 2 ? 'background' : 'secondary', `M${50 + i * 50} 126 h50 v46 a25 18 0 0 1 -50 0 Z`)),
    shape('background', rect(66, 210, 480, 180)),
    group({ transform: 'translate(200 322) scale(.98)' }, [...wheel(0, 0, 58, 8), ...wheel(190, 0, 58, 8), ink('pen', BIKE, { style: { strokeWidth: 6 } })]),
    shape('highlight', rect(470, 226, 58, 84)),
    ink('line', NOTE, { style: { stroke: 'var(--brand-background)', strokeWidth: 5 } }),
    ink('line', NOTE),
    shape('text', rect(590, 210, 136, 200)),
    shape('background', rect(610, 230, 96, 100)),
    ink('line', 'M0 411 H800', { style: { strokeWidth: 3 } }),
    text(58, 94, 74, 'Spokes', { head: true, on: 'lines' }),
    text(744, 82, fitted(whole, 24, 380), whole, { on: 'lines', anchor: 'end' })
  ]),
  tall: ({ whole, say, money }) => sheet(212, 300, [
    paper(212, 300),
    shape('background', rect(0, 0, 212, 300)),
    shape('primary', rect(0, 0, 212, 14)),
    text(18, 50, 24, 'Spokes', { head: true }),
    text(18, 72, 9, say('invoice')),
    ...([['chain', 28], ['pads', 19.5], ['work', 36]] as const).flatMap(([item, price], i) => [
      text(18, 112 + i * 24, 10, say(item)),
      text(194, 112 + i * 24, 10, money(price), { anchor: 'end' }),
      ink('line', `M18 ${119 + i * 24} H194`, { style: { strokeWidth: 0.6 } })
    ]),
    shape('secondary', rect(84, 186, 110, 28)),
    text(92, 205, 12, say('total'), { head: true }),
    text(188, 205, 12, `€ ${money(83.5)}`, { head: true, anchor: 'end' }),
    text(18, 262, fitted(whole, 10, 176), whole),
    text(18, 279, fitted(say('paid'), 8, 190), say('paid'))
  ]),
  square: ({ a, b }) => {
    const size = Math.min(fitted(a, 27, 202), fitted(b, 27, 202))
    return sheet(238, 238, [
      shape('primary', rect(0, 0, 238, 238)),
      shape('secondary', oval(200, 40, 84)),
      ...wheel(200, 40, 84, 10),
      ink('line', rect(0, 0, 238, 238)),
      text(18, 178, size, a, { head: true, on: 'lines' }),
      text(18, 210, size, b, { head: true, on: 'lines' })
    ])
  },
  wide: ({ whole, say }) => sheet(366, 240, [
    paper(366, 240),
    shape('background', rect(0, 0, 366, 240)),
    text(20, 40, 22, say('guide'), { head: true }),
    text(20, 58, 10, say('version')),
    ...ROLES.map((role, i) => shape(role, rect(20 + i * 66, 76, 60, 62))),
    text(20, 200, 52, 'Aa', { head: true }),
    text(104, 180, fitted(whole, 13, 240), whole, { head: true }),
    text(104, 199, fitted(say('body'), 10, 246), say('body'))
  ]),
  card: ({ whole, say }) => sheet(306, 180, [
    shape('text', rect(0, 0, 306, 180)),
    shape('secondary', oval(250, 130, 46)),
    ...wheel(250, 130, 34, 6),
    text(22, 54, 32, 'Spokes', { head: true, on: 'lines' }),
    text(22, 76, fitted(whole, 11, 260), whole, { on: 'lines' }),
    text(22, 154, 10, say('place'), { on: 'lines' })
  ])
}

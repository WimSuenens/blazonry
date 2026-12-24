import type { Drawings } from './draw'
import type { Role } from './brands'
import { h } from 'vue'
import { digits } from './brands'
import { fitted, group, ink, oval, paper, rect, shape, sheet, text } from './draw'

// Carry One, a bookkeeper for market traders: an abacus that counts the decided parts. At ten the row of ones goes back
// and one bead of the tens moves, which is what the name says.
const RODS: Role[] = ['highlight', 'secondary', 'text', 'primary']
const place = (bead: number, moved: number) => 78 + bead * 31 + (bead < 10 - moved ? 0 : 124)
const BARS = [40, 62, 54, 78, 92, 118]

export const carryOne: Drawings = {
  front: ({ a, b, count, approved, say }) => {
    const size = Math.min(fitted(a, 30, 214), fitted(b, 30, 214))
    const moved = digits(count)
    const state = approved ? say('adds') : count > 8 ? say(`draft${count - 8}`) : say('eight')
    return sheet(800, 420, [
      shape('background', rect(20, 8, 760, 404)),
      shape('text', `${rect(36, 24, 520, 372)} M54 42 v336 h484 v-336 Z`),
      ...RODS.map((tone, rod) => group({ key: tone }, [
        ink('line', `M54 ${88 + rod * 82} H538`, { style: { strokeWidth: 3 } }),
        ...Array.from({ length: 10 }, (_, bead) => shape(tone, oval(0, 88 + rod * 82, 14, 31), {
          'key': bead,
          'data-part': 'bead',
          'style': { transform: `translateX(${place(bead, moved[rod]!)}px)`, transitionDelay: `${rod === 2 ? 120 : bead * 12}ms` }
        }))
      ])),
      text(580, 66, 34, 'Carry One', { head: true }),
      text(580, 118, size, a),
      text(580, 118 + size * 1.25, size, b),
      shape('secondary', rect(580, 206, 176, 128)),
      h('text', { 'key': approved ? 'all' : 'some', 'x': 668, 'y': 298, 'font-size': 88, 'text-anchor': 'middle', 'data-type': 'head', 'data-part': 'total' }, approved ? '11' : '8'),
      text(580, 362, fitted(state, 14, 196), state)
    ])
  },
  tall: ({ whole, say }) => sheet(212, 300, [
    paper(212, 300),
    shape('background', rect(0, 0, 212, 300)),
    shape('primary', rect(0, 0, 14, 300)),
    text(32, 46, 22, 'Carry One', { head: true }),
    text(32, 82, 10, say('dear')),
    ...([['letter1', 104], ['letter2', 117], ['letter3', 139], ['letter4', 152]] as const).map(([key, y]) => text(32, y, fitted(say(key), 9, 176), say(key))),
    text(32, 184, 10, say('bye')),
    ink('pen', 'M32 208 c10 -18 16 10 24 -4 s10 12 20 -2 s14 8 26 -4', { style: { strokeWidth: 2 } }),
    ink('line', 'M32 252 H196', { style: { strokeWidth: 0.6 } }),
    text(32, 270, fitted(whole, 9.5, 168), whole)
  ]),
  square: ({ say }) => sheet(238, 238, [
    group({ transform: 'rotate(-9 119 119)' }, [
      shape('primary', `${oval(119, 119, 108)} ${oval(119, 119, 98)}`),
      shape('primary', oval(119, 119, 90)),
      h('path', { id: 'example-ring', d: 'M47 119 a72 72 0 0 1 144 0', fill: 'none' }),
      h('text', { 'font-size': 13, 'data-on': 'lines', 'text-anchor': 'middle' }, [h('textPath', { href: '#example-ring', startOffset: '50%' }, say('checked'))]),
      text(119, 142, fitted(say('correct'), 48, 172), say('correct'), { head: true, on: 'lines', anchor: 'middle' }),
      text(119, 172, 13, say('date'), { on: 'lines', anchor: 'middle' })
    ])
  ]),
  wide: ({ say }) => sheet(366, 240, [
    paper(366, 240),
    shape('text', rect(0, 0, 176, 240)),
    shape('background', rect(176, 0, 190, 240)),
    text(18, 44, 26, say('report1'), { head: true, on: 'lines' }),
    text(18, 74, 26, say('report2'), { head: true, on: 'lines' }),
    text(18, 216, 11, say('stall'), { on: 'lines' }),
    ...BARS.map((height, i) => shape(i === 5 ? 'primary' : 'secondary', rect(196 + i * 26, 200 - height, 20, height))),
    ink('line', 'M190 200 H354'),
    text(196, 42, fitted(say('turnover'), 13, 156), say('turnover'), { head: true }),
    text(196, 220, 9, say('months'))
  ]),
  card: ({ whole, say }) => sheet(306, 180, [
    paper(306, 180),
    shape('background', rect(0, 0, 306, 180)),
    shape('secondary', 'M0 0 H306 L153 92 Z'),
    shape('highlight', rect(254, 100, 36, 44)),
    text(272, 128, 18, '1', { head: true, on: 'lines', anchor: 'middle' }),
    text(20, 142, 20, 'Carry One', { head: true }),
    text(20, 160, fitted(whole, 10.5, 226), whole || say('dear'))
  ])
}

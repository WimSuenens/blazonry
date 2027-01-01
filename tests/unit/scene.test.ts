import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import type { VNode } from 'vue'
import type { Scene, Sheet } from '../../app/utils/scene'
import { changed, clashing, lineOf, placeOf, rewound, stepsOf, withPending, partOf } from '../../app/utils/scene'
import { DIRECTION_TYPE, fit, slip, surface } from '../../app/utils/scene-draw'
import type { Pen } from '../../app/utils/scene-draw'
import { PARTS, sceneOf } from '../../server/interview/scene'
import { NEEDS } from '../../server/interview/topics'
import { createStore, migrate } from '../../server/utils/store'

const filled = (n: number, text: string, status: 'approved' | 'draft' | 'review' = 'approved') => ({ n, text, section: 'Purpose', status })
const empty: Scene = { parts: {}, name: null, reason: '', direction: null, colours: [], fonts: [], logo: false, last: 0 }
const grown: Scene = {
  ...empty,
  parts: { purpose: filled(4, 'A repaired bike beats a new one.'), values: filled(5, 'We repair before we replace.'), complaint: filled(8, 'Say what happened.'), line: filled(9, 'Core line: "Back on the road today."'), name: filled(10, 'The name is "Spokes".'), colour: filled(11, 'Red.') },
  name: 'Spokes', direction: 'plain', colours: [{ role: 'background', name: 'Paper', hex: '#FFFFFF' }, { role: 'text', name: 'Ink', hex: '#111111' }, { role: 'primary', name: 'Red', hex: '#A01F1F' }]
}
const pen = (more: Partial<Pen> = {}): Pen => ({ ...DIRECTION_TYPE.plain, logo: null, conflict: [], tags: true, say: key => key, ...more })
const flat = (nodes: unknown): VNode[] => (Array.isArray(nodes) ? nodes : [nodes]).flatMap(n => (n && typeof n === 'object' ? [n as VNode, ...flat((n as VNode).children)] : []))
const words = (nodes: VNode[]) => flat(nodes).filter(n => n.type === 'tspan' || (n.type === 'text' && typeof n.children === 'string')).map(n => n.children).join(' ')
const slots = (nodes: VNode[]) => Object.fromEntries(flat(nodes).filter(n => n.props?.['data-slot']).map(n => [n.props!['data-slot'], n.props!['data-status']]))

describe('the state of the drawing', () => {
  it('knows the same needs in the browser and on the server, and each is a need of the interview', () => {
    for (const [part, need] of Object.entries(PARTS)) {
      expect(partOf(need)).toBe(part)
      expect(NEEDS.map(n => n.id)).toContain(need)
    }
  })

  it('shows what is on the table as a draft, and leaves what is decided alone', () => {
    const sheet = withPending(grown, [{ settles: ['purpose.problem', 'purpose.values'], text: 'One sentence for both.' }, { settles: ['core.line'], text: ' ' }])
    expect(sheet.parts.purpose).toMatchObject({ n: null, status: 'draft' })
    expect(sheet.parts.values!.merged).toBe(true)
    expect(sheet.parts.line!.n).toBe(9)
    expect(grown.parts.purpose!.n).toBe(4)
  })

  it('draws in the typefaces of the proposal, and in those of the book without one', () => {
    const fonts = [{ role: 'heading', family: 'Archivo' }]
    expect(withPending(grown, [], [], fonts).fonts).toEqual(fonts)
    expect(withPending({ ...grown, fonts }, []).fonts).toEqual(fonts)
  })

  it('draws a name only when the answer holds one', () => {
    expect(withPending(empty, [{ settles: ['naming.name'], text: 'Spokes' }]).name).toBe('Spokes')
    expect(withPending(empty, [{ settles: ['naming.name'], text: 'We keep the name “Spokes” as it is on the window.' }]).name).toBe('Spokes')
    expect(withPending(empty, [{ settles: ['naming.name'], text: 'A short name that says what we do for people.' }]).name).toBeNull()
    expect(lineOf('Core line: Back on the road today.')).toBe('Back on the road today.')
  })

  it('goes back in time decision by decision', () => {
    expect(stepsOf(grown)).toEqual([4, 5, 8, 9, 10, 11])
    expect(rewound(grown, 0)).toMatchObject({ parts: {}, name: null, direction: null, colours: [] })
    expect(rewound(grown, 3).direction).toBe('plain')
    expect(rewound(grown, 5)).toMatchObject({ name: 'Spokes', colours: [] })
    expect(rewound(grown, 6)).toEqual(grown)
  })

  it('says which decision changed what', () => {
    const next = { ...grown, parts: { ...grown.parts, line: filled(9, 'Another line.'), proof: filled(12, 'Within a day.') } }
    expect(changed(grown, next)).toEqual([{ part: 'line', n: 9 }, { part: 'proof', n: 12 }])
    expect(changed(grown, grown)).toEqual([])
    const again = { ...grown, parts: { ...grown.parts, line: { ...grown.parts.line!, status: 'review' as const } } }
    expect(changed(grown, again)).toEqual([])
    expect(changed(again, grown)).toEqual([])
  })

  it('finds the parts of a contradiction, by decision and by new line', () => {
    const pending = [{ settles: ['positioning.proofs'], text: 'Every day.' }]
    expect(clashing(withPending(grown, pending), ['D5', 'L1'], pending)).toEqual(['values', 'proof'])
    expect(clashing(grown, ['D99', 'L7'], pending)).toEqual([])
  })

  it('draws the first place the sentence names', () => {
    expect(placeOf('They see our van in the street, then the website.')).toBe('van')
    expect(placeOf('Via een zoekopdracht op Google.')).toBe('site')
    expect(placeOf('Devant la vitrine de la boutique.')).toBe('shop')
    expect(placeOf('Through a friend.')).toBe('site')
    expect(placeOf('Op straat, langs de gevel en het bord van de werkplaats.')).toBe('shop')
    expect(placeOf('Via een zoekresultaat van Google.')).toBe('site')
    expect(placeOf('Op de zijkant van onze bestelwagen.')).toBe('van')
    expect(placeOf('A delivery van in the street.')).toBe('van')
    expect(placeOf(undefined)).toBe('site')
  })
})

describe('the drawing', () => {
  it('starts hatched, on every place', () => {
    for (const place of ['site', 'van', 'shop'] as const) {
      expect(Object.values(slots(surface(place, empty, pen())))).toSatisfy((all: string[]) => all.length >= 4 && all.every(s => s === 'open'))
    }
  })

  it('draws the texts, their numbers and what needs another look', () => {
    const sheet: Sheet = { ...grown, parts: { ...grown.parts, values: filled(5, 'We repair before we replace.', 'review') } }
    const drawn = surface('site', sheet, pen())
    expect(words(drawn)).toContain('Back on the road')
    expect(words(drawn)).not.toContain('Core line')
    expect(slots(drawn)).toMatchObject({ values: 'review', line: 'approved', proof: 'open', name: 'approved' })
    expect(flat(drawn).filter(n => n.props?.['data-tag']).map(n => n.props!['data-tag']).sort()).toEqual(['line', 'name', 'purpose', 'values'])
    expect(flat(surface('site', sheet, pen({ tags: false }))).some(n => n.props?.['data-tag'])).toBe(false)
  })

  it('draws no line through a text', () => {
    const nodes = flat(surface('site', { ...grown, direction: 'exact' }, pen({ tags: false })))
    const upright = nodes.filter(n => n.type === 'line' && n.props!.x1 === n.props!.x2)
    const values = nodes.find(n => n.props?.['data-slot'] === 'values')!
    const top = Math.min(...flat(values.children).filter(n => n.type === 'tspan').map(n => Number(n.props!.y))) - 20
    expect(upright).toHaveLength(1)
    expect(Number(upright[0]!.props!.y2)).toBeLessThanOrEqual(top)
  })

  it('outlines only what contradicts', () => {
    const wrong = (conflict: Pen['conflict']) => flat(surface('site', grown, pen({ conflict }))).filter(n => n.props?.['data-wrong'] !== undefined).length
    expect(wrong([])).toBe(0)
    expect(wrong(['values', 'line'])).toBe(2)
  })

  it('gives each direction its own layout', () => {
    const drawings = (['plain', 'close', 'exact'] as const).map(direction => JSON.stringify(flat(surface('site', { ...grown, direction }, pen())).map(n => [n.type, n.props?.x, n.props?.y, n.props?.fill])))
    expect(new Set(drawings).size).toBe(3)
  })

  it('makes a long text smaller, then cuts it, and never leaves the box', () => {
    const style = { font: 'Inter' }
    expect(fit('Short.', 300, 60, 40, style)).toEqual({ size: 40, lines: ['Short.'] })
    const long = fit(Array.from({ length: 80 }, () => 'word').join(' '), 300, 60, 40, style)
    expect(long.size).toBe(15)
    expect(long.lines.length * 15 * 1.18).toBeLessThanOrEqual(60)
    expect(long.lines.at(-1)).toMatch(/…$/)
    expect(fit('Donaudampfschifffahrtsgesellschaftskapitän', 100, 20, 20, style).lines).toHaveLength(1)
  })

  it('writes no price or number on the papers, for nobody decided one', () => {
    for (const kind of ['message', 'card', 'bill'] as const) expect(words(slip(kind, grown, pen()))).not.toMatch(/\d/)
  })
})

describe('the scene on the server', () => {
  it('starts empty and keeps the chosen direction', () => {
    const db = new DatabaseSync(':memory:')
    migrate(db)
    const store = createStore(db)
    const owner = store.createUser({ email: 'o@example.org', name: 'Olga', role: 'owner' })
    const project = store.createProject(owner.id, 'Spokes')
    expect(sceneOf(store, project)).toMatchObject({ parts: {}, name: null, direction: null, logo: false, last: 0 })
    store.setDirection(project.id, 'close')
    store.setDirection(project.id, 'exact')
    expect(sceneOf(store, project).direction).toBe('exact')
  })
})

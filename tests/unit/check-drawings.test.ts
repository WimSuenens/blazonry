import { describe, expect, it } from 'vitest'
import { checkIcon, checkSet, pathPoints, rulesFor } from '../../server/drawing/check-icons'
import { checkLogo } from '../../server/drawing/check-logo'
import { serializeDoc, setList } from '../../server/interview/brand'
import { fullBook } from './book-fixture'
import { loadPlugin, pluginScripts } from './plugin'

const PALETTE = ['#F6F1E7', '#1D1B16', '#9C3D1B', '#E3B02D']
const rules = rulesFor(1.5, PALETTE)

const logo = (extra = '', root = 'viewBox="0 0 300 80" role="img" aria-label="Bike shop"') =>
  `<svg xmlns="http://www.w3.org/2000/svg" ${root}><circle cx="40" cy="40" r="30" fill="none" stroke="#9C3D1B" stroke-width="5"/><text x="90" y="55" font-family="serif" font-size="40" fill="#1D1B16" textLength="190" lengthAdjust="spacingAndGlyphs">Bike shop</text>${extra}</svg>`
const icon = (body: string, root = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"') =>
  `<svg xmlns="http://www.w3.org/2000/svg" ${root}>${body}</svg>`

const LOGOS: Record<string, string> = {
  'good': logo(),
  'no viewBox': logo('', 'role="img" aria-label="x"'),
  'no role': logo('', 'viewBox="0 0 300 80"'),
  'script': logo('<script>alert(1)</script>'),
  'event handler': logo('<rect width="1" height="1" fill="#1D1B16" onclick="x()"/>'),
  'external': logo('<image href="https://example.org/a.png"/>'),
  'text without length': logo('<text x="1" y="1" fill="#1D1B16">x</text>'),
  'off palette': logo('<rect width="1" height="1" fill="#FF00FF"/>'),
  'colour name': logo('<rect width="1" height="1" fill="red"/>'),
  'no colour': '<svg viewBox="0 0 10 10" role="img" aria-label="x"><rect width="1" height="1"/></svg>',
  'not svg': '<div>hello</div>'
}
const ICONS: Record<string, string> = {
  'good': icon('<path d="M4 12h16M14 6l6 6-6 6"/>'),
  'wrong viewBox': icon('<path d="M4 12h16"/>', 'viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.5"'),
  'filled': icon('<circle cx="12" cy="12" r="8" fill="#9C3D1B"/>'),
  'wrong stroke': icon('<path d="M4 12h16" stroke-width="2"/>'),
  'outside area': icon('<path d="M1 12h22"/>'),
  'arc outside': icon('<path d="M12 2 A 12 12 0 1 1 12 22"/>'),
  'mixed caps': icon('<path d="M4 12h8"/><path d="M14 12h6" stroke-linecap="butt"/>'),
  'off palette': icon('<path d="M4 12h16" stroke="#00FF00"/>'),
  'text': icon('<text x="2" y="12">A</text>'),
  'transform': icon('<g transform="rotate(10)"><path d="M4 12h16"/></g>'),
  'class': icon('<path class="a" d="M4 12h16"/>'),
  'style': icon('<style>path{stroke:red}</style><path d="M4 12h16"/>'),
  'raster': icon('<image href="data:image/png;base64,AAAA"/>'),
  'empty': icon(''),
  'two colours': icon('<path d="M4 12h8"/><path d="M14 12h6" stroke="#9C3D1B"/>'),
  'unknown element': icon('<defs/><path d="M4 12h16"/>'),
  'circle ok': icon('<circle cx="12" cy="12" r="10"/>'),
  'circle too big': icon('<circle cx="12" cy="12" r="11"/>')
}

describe('the drawing checkers', () => {
  it('accept a clean logo and a clean icon', () => {
    expect(checkLogo(LOGOS.good!, PALETTE)).toEqual([])
    expect(checkIcon(ICONS.good!, rules).problems).toEqual([])
  })

  it('name what is wrong, one finding per fault', () => {
    expect(checkLogo(LOGOS['off palette']!, PALETTE)).toEqual(['colour #FF00FF is not in the palette of brand.md'])
    expect(checkLogo(LOGOS['text without length']!, PALETTE)[0]).toContain('no textLength')
    expect(checkLogo(LOGOS['no colour']!, PALETTE)).toContain('the logo names no colour; give every shape an explicit fill or stroke from the palette')
    expect(checkLogo(logo(), PALETTE, { mono: true })).toEqual(['the one-colour version uses 2 colours'])
    expect(checkIcon(ICONS['wrong stroke']!, rules).problems[0]).toContain('stroke-width 2, brand.md says 1.5')
    expect(checkIcon(ICONS['outside area']!, rules).problems[0]).toContain('outside the safe area of 2 to 22')
    expect(checkIcon(ICONS['arc outside']!, rules).problems[0]).toContain('outside the safe area')
    expect(checkIcon(ICONS['circle too big']!, rules).problems[0]).toContain('outside the safe area')
    expect(checkIcon(ICONS['circle ok']!, rules).problems).toEqual([])
  })

  it('reads the points of a path, with relative commands and arcs', () => {
    expect(pathPoints('M4 12h16')).toEqual([[4, 12], [20, 12]])
    expect(pathPoints('m2 2 l3 3').at(-1)).toEqual([5, 5])
    expect(pathPoints('M2 12 A10 10 0 0 1 22 12').every(([x]) => x! >= 1.99 && x! <= 22.01)).toBe(true)
  })

  it('judges a set: names, size, and one cap and join throughout', () => {
    const ok = ICONS.good!
    const round = icon('<path d="M4 12h16"/>', 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="butt" stroke-linejoin="miter"')
    expect(checkSet([{ file: 'arrow-right.svg', text: ok }, { file: 'line.svg', text: ok }], rules)).toEqual([])
    expect(checkSet([{ file: 'Arrow_Right.svg', text: ok }], rules)[0]!.problem).toContain('lower-case words joined by hyphens')
    expect(checkSet([{ file: 'a.svg', text: ok }, { file: 'b.svg', text: ok }, { file: 'c.svg', text: round }], rules)).toEqual([{ file: 'c.svg', problem: 'line cap and join butt/miter differ from the rest of the set (round/round)' }])
    expect(checkSet(Array.from({ length: 13 }, (_, i) => ({ file: `i${String.fromCharCode(97 + i)}.svg`, text: ok })), rules)[0]).toEqual({ file: '(set)', problem: 'a custom set has at most 12 icons, this one has 13' })
  })
})

const scripts = pluginScripts(['check-logo.mjs', 'check-icons.mjs', 'brand.mjs'])
describe.skipIf(!scripts)('the same findings as the branding plugin', () => {
  const doc = fullBook('en', true)
  setList(doc, 'icons', [{ source: 'custom', set: 'Bike shop icons', licence: 'open', size: '24', stroke: '1.5', path: 'assets/icons' }])
  const brandText = serializeDoc(doc)

  it('for every logo of the corpus', async () => {
    const plugin = await loadPlugin(scripts!, 'check-logo.mjs')
    for (const [name, svg] of Object.entries(LOGOS)) {
      for (const mono of [false, true]) expect(checkLogo(svg, PALETTE, { mono }), `${name} mono=${mono}`).toEqual(plugin.checkLogo(svg, brandText, { mono }))
    }
  })

  it('for every icon of the corpus, and for sets', async () => {
    const plugin = await loadPlugin(scripts!, 'check-icons.mjs')
    const theirRules = plugin.rulesOf(brandText)
    for (const [name, svg] of Object.entries(ICONS)) expect(checkIcon(svg, rules), name).toEqual(plugin.checkIcon(svg, theirRules))
    const sets = [
      Object.entries(ICONS).map(([name, text]) => ({ file: `${name.replace(/ /g, '-')}.svg`, text })),
      Array.from({ length: 13 }, (_, i) => ({ file: `i${String.fromCharCode(97 + i)}.svg`, text: ICONS.good! })),
      [{ file: 'Bad_Name.svg', text: ICONS.good! }]
    ]
    for (const files of sets) expect(checkSet(files, rules)).toEqual(plugin.checkSet(files, theirRules))
    for (const d of ['M4 12h16', 'm2 2 l3 3 h4 v-2', 'M2 12 A10 10 0 0 1 22 12', 'M3 3 C 5 1, 9 1, 12 3 S 20 8, 22 3 Q 12 22 2 2 z']) expect(pathPoints(d)).toEqual(plugin.pathPoints(d))
  })
})

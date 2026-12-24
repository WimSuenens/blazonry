import fs from 'node:fs'
import { describe, expect, it } from 'vitest'
import { EXAMPLES, cssOf, decided, digits, exampleOf, newPick } from '../../app/examples/brands'
import { GLYPHS, lettersOf } from '../../app/examples/stars'
import { contrastRatio } from '../../app/utils/contrast'

describe('the example brands of the marketing page', () => {
  it('have three palettes and three type pairs each, and are found by their address', () => {
    for (const brand of EXAMPLES) {
      expect(brand.palettes).toHaveLength(3)
      expect(brand.types).toHaveLength(3)
      expect(exampleOf(brand.slug)).toBe(brand)
    }
    for (const wrong of ['acme', undefined, ['spokes', 'nightjar']]) expect(exampleOf(wrong)).toBeUndefined()
  })

  it('keep text readable on the background, and the background colour as text on the primary colour', () => {
    for (const { colours: c } of EXAMPLES.flatMap(b => b.palettes)) {
      expect(contrastRatio(c.text, c.background)).toBeGreaterThanOrEqual(7)
      expect(contrastRatio(c.background, c.primary)).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('have a file and a licence for every typeface', () => {
    const css = fs.readFileSync('app/assets/css/example-fonts.css', 'utf8')
    for (const family of new Set(EXAMPLES.flatMap(b => b.types.flatMap(t => [t.head, t.body])))) {
      const file = css.match(new RegExp(`font-family: "${family}";.*examples/([\\w-]+)\\.woff2`))?.[1]
      expect(file, family).toBeTruthy()
      expect(fs.existsSync(`app/assets/fonts/examples/${file}.woff2`), family).toBe(true)
      expect(fs.readFileSync(`app/assets/fonts/examples/${file}.LICENSE.txt`, 'utf8'), family).toMatch(/SIL Open Font License/i)
    }
  })

  it.each(['en', 'nl', 'fr'])('can draw every core line of Nightjar in stars (%s)', (locale) => {
    const lines = JSON.parse(fs.readFileSync(`i18n/locales/${locale}.json`, 'utf8')).stage.brands.nightjar.lines as Record<string, { a: string, b: string }>
    for (const { a, b } of Object.values(lines)) for (const c of lettersOf(a + b)) if (c !== ' ') expect(GLYPHS[c], `"${c}" in ${a} ${b}`).toBeTruthy()
  })

  it('carry the one: eight, nine, ten and eleven on the rods', () => {
    expect([8, 9, 10, 11].map(digits)).toEqual([[0, 0, 0, 8], [0, 0, 0, 9], [0, 0, 1, 0], [0, 0, 1, 1]])
  })

  it('leave as CSS variables, five colours and two typefaces', () => {
    const { name, palettes, types } = exampleOf('nightjar')!
    const css = cssOf(name, palettes[1]!.colours, types[0]!)
    expect(css.match(/--brand-[\w-]+: [^;]+;/g)).toHaveLength(7)
    expect(css).toContain('--brand-background: #10231c;')
    expect(css).toContain('--brand-font-heading: "Gloock";')
  })

  it('count what is decided, the first option too', () => {
    expect(decided(newPick())).toBe(0)
    expect(decided({ ...newPick(), line: 0, palette: 2 })).toBe(2)
  })
})

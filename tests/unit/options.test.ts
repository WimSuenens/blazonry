import { describe, expect, it } from 'vitest'
import { optionMeant, valueOf } from '../../app/utils/options'

const pair = (label: string, heading: string, body: string) => ({ label, fonts: [{ role: 'heading', family: heading }, { role: 'body', family: body }] })
const fonts = [pair('Roboto Slab en Source Sans 3', 'Roboto Slab', 'Source Sans 3'), pair('Barlow en Source Sans 3', 'Barlow', 'Source Sans 3'), pair('Roboto en Source Sans 3', 'Roboto', 'Source Sans 3')]
const palette = (label: string, ...hexes: string[]) => ({ label, colours: hexes.map((hex, i) => ({ role: i ? 'text' : 'background', name: `c${i}`, hex })) })
const palettes = [palette('Warm', '#FFF8EE', '#3A2618'), palette('Cool', '#F4F7FA', '#10202F')]
const signs = [{ label: 'The name alone.' }, { label: 'A symbol beside the name.' }]

describe('the option a recommendation means', () => {
  it.each([
    // What Haiku 5.5 really answered on 2027-01-01.
    [1, 'Barlow voor koppen, Source Sans 3 voor lopende tekst', fonts],
    [0, 'Roboto Slab for headings, Source Sans 3 for body text.', fonts],
    [2, 'ROBOTO with source sans 3', fonts],
    [1, 'Cool: #f4f7fa with #10202f', palettes],
    [1, valueOf(palettes[1]!), palettes],
    [1, '“a symbol beside the name”', signs]
  ])('is %i for "%s"', (index, text, options) => expect(optionMeant(options, text)).toBe(index))

  it.each([
    ['', fonts],
    ['Barlow rather than Roboto Slab, with Source Sans 3', fonts],
    ['Barlow and Inter', fonts],
    ['#F4F7FA with #3A2618', palettes],
    ['A symbol beside the name, and the wheel of the old logo stays.', signs],
    ['Barlow and Source Sans 3 in turn', [fonts[1]!, pair('The other way round', 'Source Sans 3', 'Barlow')]]
  ])('is none of them for "%s"', (text, options) => expect(optionMeant(options, text)).toBe(-1))
})

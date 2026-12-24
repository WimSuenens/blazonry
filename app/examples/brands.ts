// The three example brands of the marketing page. None of these companies exists. A visitor decides three parts of each
// from fixed options, in the browser: no server and no model. The words are in the locale files (`stage.brands`).
export const ROLES = ['background', 'text', 'primary', 'secondary', 'highlight'] as const
export type Role = typeof ROLES[number]
export type Palette = Record<Role, string>
export interface TypePair { head: string, body: string, weight: number }
export interface Pick { step: number, line: number | null, palette: number | null, type: number | null, approved: boolean }
export interface ExampleBrand {
  key: 'spokes' | 'nightjar' | 'carry'
  // What stands in the address: /?brand=carry-one.
  slug: string
  name: string
  // A brand with dark backgrounds is shown on Sable, so its light text can be read before the palette is approved.
  night?: boolean
  palettes: { key: string, colours: Palette }[]
  types: TypePair[]
}
const palette = (key: string, background: string, text: string, primary: string, secondary: string, highlight: string) => ({ key, colours: { background, text, primary, secondary, highlight } })

export const EXAMPLES: ExampleBrand[] = [
  {
    key: 'spokes',
    slug: 'spokes',
    name: 'Spokes',
    palettes: [
      palette('signal', '#FFFFFF', '#12302B', '#C43E1C', '#F6B93B', '#1B7F6B'),
      palette('canal', '#E6F2F3', '#0D2B36', '#0A6F6B', '#F59C4A', '#B5402F'),
      palette('plum', '#FBEDEA', '#2C1830', '#7B2C5E', '#F0A08E', '#33714F')
    ],
    types: [
      { head: 'Zilla Slab', body: 'Figtree', weight: 700 },
      { head: 'Jost', body: 'Source Serif 4', weight: 700 },
      { head: 'Fredoka', body: 'Work Sans', weight: 600 }
    ]
  },
  {
    key: 'nightjar',
    slug: 'nightjar',
    name: 'Nightjar',
    night: true,
    palettes: [
      palette('fire', '#14172B', '#F3E9D2', '#E8743B', '#F2C14E', '#6FA8A0'),
      palette('moss', '#10231C', '#EAF2DC', '#8FBF6A', '#E9D8A6', '#D96C4F'),
      palette('aurora', '#1D1233', '#F1E8FA', '#5FD3BC', '#C792EA', '#F2A65A')
    ],
    types: [
      { head: 'Gloock', body: 'Karla', weight: 400 },
      { head: 'Syne', body: 'Karla', weight: 700 },
      { head: 'Grenze Gotisch', body: 'Karla', weight: 600 }
    ]
  },
  {
    key: 'carry',
    slug: 'carry-one',
    name: 'Carry One',
    palettes: [
      palette('receipt', '#FFF9E8', '#22252B', '#B3261E', '#F2B8C6', '#2F5D50'),
      palette('carbon', '#F4F1FB', '#1F1A4A', '#4B3FBF', '#F7C8D4', '#C2452D'),
      palette('market', '#FFFDF4', '#1B2A1F', '#1F7A3F', '#FFD23F', '#D1345B')
    ],
    types: [
      { head: 'IBM Plex Mono', body: 'IBM Plex Sans', weight: 600 },
      { head: 'Bodoni Moda', body: 'Libre Franklin', weight: 700 },
      { head: 'Alfa Slab One', body: 'Libre Franklin', weight: 400 }
    ]
  }
]
export const newPick = (): Pick => ({ step: 0, line: null, palette: null, type: null, approved: false })
export const decided = (pick: Pick) => [pick.line, pick.palette, pick.type].filter(v => v !== null).length
export const exampleOf = (slug: unknown) => EXAMPLES.find(b => b.slug === slug)
// A number on the four rods of the abacus of Carry One: thousands, hundreds, tens and ones.
export const digits = (value: number) => [1000, 100, 10, 1].map(unit => Math.floor(value / unit) % 10)
// The file that the visitor takes along: the decided colours and typefaces as CSS variables.
export const cssOf = (name: string, colours: Palette, type: TypePair) => `/* ${name}, an example brand of Blazonry. The company does not exist. */
:root {
${ROLES.map(role => `  --brand-${role}: ${colours[role].toLowerCase()};`).join('\n')}
  --brand-font-heading: "${type.head}";
  --brand-font-body: "${type.body}";
}
`

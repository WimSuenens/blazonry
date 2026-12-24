// Spokes, the example brand of the marketing page: a bicycle repair shop that does not exist. The visitor decides its last
// three parts from fixed options, in the browser: no server and no model. The texts are in the locale files (`stage`).
export const SPOKES_ROLES = ['background', 'text', 'primary', 'secondary', 'highlight'] as const
export type SpokesRole = typeof SPOKES_ROLES[number]

export const SPOKES_LINES = ['repair', 'days', 'price'] as const

export const SPOKES_PALETTES: { key: string, colours: Record<SpokesRole, string> }[] = [
  { key: 'signal', colours: { background: '#FFFFFF', text: '#12302B', primary: '#C43E1C', secondary: '#F6B93B', highlight: '#1B7F6B' } },
  { key: 'canal', colours: { background: '#E6F2F3', text: '#0D2B36', primary: '#0A6F6B', secondary: '#F59C4A', highlight: '#B5402F' } },
  { key: 'plum', colours: { background: '#FBEDEA', text: '#2C1830', primary: '#7B2C5E', secondary: '#F0A08E', highlight: '#33714F' } }
]

// Typefaces a computer already has, so the page loads no font for a brand that does not exist.
export const SPOKES_TYPES = [
  { key: 'slab', head: 'Rockwell, "Rockwell Nova", "Roboto Slab", "DejaVu Serif", serif', body: '"Avenir Next", Avenir, "Segoe UI", sans-serif', weight: 700 },
  { key: 'geometric', head: 'Futura, "Century Gothic", "URW Gothic", sans-serif', body: 'Charter, Cambria, Georgia, serif', weight: 700 },
  { key: 'rounded', head: '"Arial Rounded MT Bold", "Hiragino Maru Gothic ProN", Quicksand, Comfortaa, sans-serif', body: '"Helvetica Neue", Arial, sans-serif', weight: 400 }
]

export interface SpokesPick { line: number | null, palette: number | null, type: number | null }

// Path data for the drawings of the example files.
export const rect = (x: number, y: number, w: number, h: number) => `M${x} ${y} h${w} v${h} h${-w} Z`
export const circle = (x: number, y: number, r: number) => `M${x - r} ${y} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0 Z`
export const spokesOf = (x: number, y: number, r: number, count: number) => Array.from({ length: count }, (_, i) => {
  const [dx, dy] = [Math.cos(i * Math.PI / count) * r, Math.sin(i * Math.PI / count) * r].map(v => Math.round(v * 100) / 100) as [number, number]
  return `M${x - dx} ${y - dy} L${x + dx} ${y + dy}`
}).join(' ')
// A text that is too long for its place gets a smaller size: a letter is about 0.58 of the size wide.
export const fitted = (text: string, size: number, width: number) => Math.min(size, Math.floor(width / (text.length * 0.58) * 10) / 10)

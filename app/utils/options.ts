// Which ready answer a recommendation means, and how a choice is read without its picture.
import type { Option } from '~/composables/useInterview'

// A palette is answered with its colours and a pair with its typefaces.
export function valueOf(o: Option): string {
  if (o.fonts?.some(f => !o.label.includes(f.family))) return `${o.label} (${o.fonts.map(f => `${f.role} ${f.family}`).join(', ')})`
  return o.colours?.length && !o.label.includes(o.colours[0]!.hex) ? `${o.label} (${o.colours.map(c => `${c.role} ${c.name} ${c.hex}`).join(', ')})` : o.label
}

const plain = (s: string) => s.toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/["“”«»'’]/g, '').replace(/\s+/g, ' ').replace(/[\s.;,]+$/, '').trim()
const escaped = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const sameSet = (a: Set<string>, b: string[]) => a.size > 0 && a.size === new Set(b).size && b.every(x => a.has(x))

// The families a text names, the longest first: "Roboto Slab" does not name "Roboto".
function familiesIn(text: string, families: string[]): Set<string> {
  let rest = text.toLowerCase()
  const named = new Set<string>()
  for (const family of [...new Set(families)].sort((a, b) => b.length - a.length)) {
    const as = new RegExp(`(?<![\\p{L}\\p{N}])${escaped(family)}(?![\\p{L}\\p{N}])`, 'giu')
    if (!as.test(rest)) continue
    named.add(family)
    rest = rest.replace(as, '|')
  }
  return named
}

// A model words its recommendation differently from the option it means. The typefaces or the colours it names say which
// one that is. A text that says more than the option stays what it is, and so does one that fits two options: then -1.
export function optionMeant(options: Option[], recommendation: string): number {
  if (!recommendation) return -1
  const exact = options.findIndex(o => o.label === recommendation || valueOf(o) === recommendation)
  if (exact >= 0) return exact
  const only = (fits: (o: Option) => boolean) => {
    const found = options.flatMap((o, i) => (fits(o) ? [i] : []))
    return found.length === 1 ? found[0]! : -1
  }
  const families = familiesIn(recommendation, options.flatMap(o => (o.fonts ?? []).map(f => f.family.toLowerCase())))
  const hexes = new Set((recommendation.match(/#[0-9a-f]{6}\b/gi) ?? []).map(h => h.toLowerCase()))
  return [
    only(o => plain(o.label) === plain(recommendation) && plain(o.label) !== ''),
    only(o => sameSet(families, (o.fonts ?? []).map(f => f.family.toLowerCase()))),
    only(o => sameSet(hexes, (o.colours ?? []).map(c => c.hex.toLowerCase())))
  ].find(i => i >= 0) ?? -1
}

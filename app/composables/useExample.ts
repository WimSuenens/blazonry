import type { Shield } from '~~/server/interview/shield'
import type { ExampleBrand, Pick } from '~/examples/brands'
import { EXAMPLES, exampleOf, newPick } from '~/examples/brands'

export const EXAMPLE_QUESTIONS = [
  { key: 'line', section: 'Core message' },
  { key: 'palette', section: 'Colour' },
  { key: 'type', section: 'Type' }
] as const
const READY = ['Purpose', 'Audience', 'Positioning', 'Personality and tone', 'Rules', 'Naming', 'Logo', 'Imagery']
export const EMPTY_SHIELD: Shield = { fields: [...READY, ...EXAMPLE_QUESTIONS.map(q => q.section)].map(section => ({ section, status: 'empty', share: 1 })), palette: null }

// The example brand of the marketing page and the choices of the visitor. The hero makes them, the sections below show them.
// Kept outside the components, so that another language does not lose the choices. A reload does.
export function useExample() {
  const { t } = useI18n()
  const route = useRoute()

  // The first brand differs per visit; /?brand=<slug> fixes it. The server chooses, and the browser takes that over.
  const slug = useState('example-brand', () => (exampleOf(route.query.brand) ?? EXAMPLES[Math.floor(Math.random() * EXAMPLES.length)]!).slug)
  const picks = useState<Record<string, Pick>>('example-picks', () => Object.fromEntries(EXAMPLES.map(b => [b.slug, newPick()])))
  const brand = computed(() => exampleOf(slug.value)!)
  const pick = computed(() => picks.value[slug.value]!)

  // `filling`: while the shield of an approved brand fills, the sections that are full already.
  function shieldOf(b: ExampleBrand, filling: string[] | null = null): Shield {
    const p = picks.value[b.slug]!
    return {
      fields: [
        ...READY.map(section => ({ section, status: 'approved' as const, share: 1 })),
        ...EXAMPLE_QUESTIONS.map(q => ({ section: q.section, status: p.approved && (!filling || filling.includes(q.section)) ? 'approved' as const : p[q.key] === null ? 'empty' as const : 'draft' as const, share: 1 }))
      ],
      palette: p.approved ? b.palettes[p.palette!]!.colours : null
    }
  }

  const words = (key: string) => t(`stage.brands.${brand.value.key}.${key}`)
  const lineOf = (i: number) => `${words(`lines.l${i + 1}.a`)} ${words(`lines.l${i + 1}.b`)}`
  const paletteOf = (i: number) => t('stage.decided.palette', { name: words(`palettes.${brand.value.palettes[i]!.key}`) })
  const pairOf = (i: number) => t('stage.pair', { head: brand.value.types[i]!.head, body: brand.value.types[i]!.body })

  // What the visitor decided, once the brand on screen is approved. Without it the page shows its own examples.
  const outcome = computed(() => {
    const { line, palette, type, approved } = pick.value
    if (!approved || line === null || palette === null || type === null) return null
    return {
      slug: brand.value.slug,
      name: brand.value.name,
      shield: shieldOf(brand.value),
      colours: brand.value.palettes[palette]!.colours,
      type: brand.value.types[type]!,
      recommended: paletteOf(0),
      answer: paletteOf(palette),
      decisions: [
        { id: 'D34', section: t('sections.core'), text: lineOf(line), status: 'approved' },
        { id: 'D35', section: t('sections.colour'), text: paletteOf(palette), status: 'approved' },
        { id: 'D36', section: t('sections.type'), text: t('stage.decided.type', { pair: pairOf(type) }), status: 'approved' }
      ]
    }
  })

  return { slug, picks, brand, pick, shieldOf, words, lineOf, pairOf, outcome }
}

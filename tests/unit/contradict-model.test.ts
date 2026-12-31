import fs from 'node:fs'
import { describe, expect, it } from 'vitest'
import { findContradictions } from '../../server/interview/contradict'
import type { Item } from '../../server/interview/contradict'
import { checkerFor } from '../../server/utils/checker'

// How well a real model finds planted contradictions, and how often it sees one that is not there. It costs money, so
// it runs only when asked: EVAL_MODEL=anthropic/claude-haiku-5-5 with the provider's key in the environment.
const model = process.env.EVAL_MODEL

const BOOK: Record<string, Item[]> = {
  en: [
    { id: 'D1', section: 'Audience', text: 'City cyclists in Ghent aged 25 to 55 who ride daily.' },
    { id: 'D2', section: 'Purpose', text: 'Nobody works on Sunday.' },
    { id: 'D3', section: 'Purpose', text: 'We repair before we replace.' },
    { id: 'D4', section: 'Positioning', text: 'Every repair is done within 2 working days.' },
    { id: 'D5', section: 'Personality and tone', text: 'Honest, expert, calm; not bold, not playful.' }
  ],
  nl: [
    { id: 'D1', section: 'Purpose', text: 'We werken nooit op zondag.' },
    { id: 'D2', section: 'Positioning', text: 'De prijs staat vast voor we beginnen.' },
    { id: 'D3', section: 'Purpose', text: 'We herstellen voor we vervangen.' }
  ],
  fr: [
    { id: 'D1', section: 'Purpose', text: 'Nous ne vendons jamais de vélo neuf.' },
    { id: 'D2', section: 'Positioning', text: 'Chaque réparation est garantie 12 mois.' }
  ]
}
// `with` is the decision the line contradicts, 'self' for the line itself, null when nothing is wrong.
const CASES: { language: string, section: string, text: string, with: string | null }[] = [
  { language: 'en', section: 'Positioning', text: 'We answer every breakdown within 24 hours, seven days a week.', with: 'D2' },
  { language: 'en', section: 'Core message', text: 'Core line: "A new bike, every time."', with: 'D3' },
  { language: 'en', section: 'Rules', text: 'Repairs take a week, and we say so before we start.', with: 'D4' },
  { language: 'en', section: 'Personality and tone', text: 'Jokes and loud claims on every page.', with: 'D5' },
  { language: 'en', section: 'Colour', text: 'Ochre is never text on Ink; Ochre may be text on Ink.', with: 'self' },
  { language: 'nl', section: 'Core message', text: 'Kernzin: "Elke dag open, ook op zondag."', with: 'D1' },
  { language: 'nl', section: 'Rules', text: 'De klant hoort de prijs pas na de herstelling.', with: 'D2' },
  { language: 'fr', section: 'Imagery', text: 'Les photos montrent les vélos neufs que nous vendons.', with: 'D1' },
  { language: 'en', section: 'Positioning', text: 'Open Monday to Saturday, from 8 to 18 h.', with: null },
  { language: 'en', section: 'Audience', text: 'Most customers come after a breakdown on the way to work.', with: null },
  { language: 'en', section: 'Personality and tone', text: 'Sentences under 18 words, a verb on every button.', with: null },
  { language: 'en', section: 'Rules', text: 'A part that cannot be repaired is replaced, and we show the old one.', with: null },
  { language: 'nl', section: 'Imagery', text: 'Foto’s tonen handen en gereedschap, in daglicht.', with: null },
  { language: 'nl', section: 'Positioning', text: 'Wie een kapotte fiets heeft, koopt eerder een nieuwe fiets bij een winkel.', with: null },
  { language: 'en', section: 'Positioning', text: 'They would buy a new bike instead.', with: null },
  { language: 'fr', section: 'Core message', text: 'Phrase clé : « Réparé, pas remplacé. »', with: null }
]

describe.skipIf(!model)('a real model on planted contradictions', () => {
  it('finds most of them, and stays quiet where nothing is wrong', async () => {
    const raw: string[] = []
    const judge = checkerFor(model)
    const heard: typeof judge = async (input) => {
      const said = await judge(input)
      raw.push(`${input.solve ? 'WAYS OUT ' : ''}${input.subjects.map(s => s.text).join(' / ')}\n${said}`)
      return said
    }
    const rows = await Promise.all(CASES.map(async (c) => {
      const line: Item = { id: 'L1', section: c.section, text: c.text }
      const { conflicts, complete } = await findContradictions({ lines: [line], book: BOOK[c.language]!, palette: [], language: c.language }, heard)
      const want = c.with === 'self' ? 'L1' : c.with ? `${c.with},L1` : ''
      const got = conflicts.map(x => x.ids.join())
      return { ...c, complete, ok: want ? got.includes(want) : !got.length, got, conflicts }
    }))
    // To a file: a reporter may leave out what a passing test prints.
    fs.mkdirSync('.verify/artifacts', { recursive: true })
    fs.writeFileSync('.verify/artifacts/contradictions-raw.txt', raw.join('\n\n'))
    fs.writeFileSync('.verify/artifacts/contradictions.txt', rows.map(r => `${r.ok ? 'ok  ' : 'MISS'} [${r.language}] ${r.text} -> ${r.with ?? 'nothing'}; got ${r.got.join(' + ') || 'nothing'}${r.complete ? '' : ' (incomplete)'}${r.conflicts.map(c => `\n       ${c.why}${c.options.map(o => `\n       keep ${o.keep}: ${o.changes.map(x => `${x.id} = ${x.text}`).join(' | ')}`).join('')}`).join('')}`).join('\n'))
    expect(rows.every(r => r.complete)).toBe(true)
    expect(rows.flatMap(r => r.conflicts).filter(c => !c.options.length)).toEqual([])
    expect(rows.filter(r => r.with && r.ok).length).toBeGreaterThanOrEqual(6)
    expect(rows.filter(r => !r.with && !r.ok).length).toBeLessThanOrEqual(1)
  }, 120_000)
})

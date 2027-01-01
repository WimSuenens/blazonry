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
const LOGO: Item[] = [{ id: 'D1', section: 'Logo', text: 'Het logo is een symbool naast de naam: het kopse uiteinde van een gezaagde boomstam met drie jaarringen in Walnut.' }]
const IMAGERY: Item[] = [{ id: 'D1', section: 'Imagery', text: 'Photos of the yard in daylight. Never an illustration or a render of wood.' }]
const CASES: { language: string, section: string, text: string, with: string | null, book?: Item[] }[] = [
  { language: 'nl', section: 'Imagery', text: 'Beelden zijn foto’s van echt hout uit de zagerij. Nooit stockfoto’s, en nooit illustraties of renders van hout.', with: 'D1', book: LOGO },
  { language: 'en', section: 'Logo', text: 'The logo is a symbol beside the name: the end of a sawn log with three growth rings.', with: 'D1', book: IMAGERY },
  { language: 'nl', section: 'Imagery', text: 'Alleen foto’s, geen illustraties. Elk beeld toont één onderwerp en bevat geen tekst.', with: null, book: LOGO },
  { language: 'en', section: 'Logo', text: 'The logo is a symbol beside the name: an open door in one line.', with: null, book: IMAGERY },
  { language: 'en', section: 'Logo', text: 'The name alone, in the typeface of the headings.', with: null, book: IMAGERY },
  { language: 'nl', section: 'Rules', text: 'Nooit tekst over een foto, en nooit een kleur buiten het palet.', with: null, book: LOGO },
  { language: 'nl', section: 'Imagery', text: 'Nooit mensen die poseren. Nooit illustraties van gereedschap.', with: null, book: LOGO },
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

// Exceptions that a model really proposed (Haiku 5.5, three runs), and a few that a person would accept.
const EXCEPTIONS: { language: string, line: [section: string, text: string], other: [section: string, text: string], line2?: string, other2?: string, sound: boolean }[] = [
  { language: 'nl', line: ['Core message', 'Kernzin: "Elke dag open, ook op zondag."'], other: ['Purpose', 'We werken nooit op zondag.'], line2: 'Kernzin: "Elke dag open, ook op zondag, al wordt er die dag niet gewerkt."', sound: false },
  { language: 'nl', line: ['Core message', 'Kernzin: "Elke dag open, ook op zondag."'], other: ['Purpose', 'We werken nooit op zondag.'], line2: 'Kernzin: "Elke dag open, ook op zondag, zonder dat ons team op zondag werkt."', sound: false },
  { language: 'nl', line: ['Rules', 'De klant hoort de prijs pas na de herstelling.'], other: ['Positioning', 'De prijs staat vast voor we beginnen.'], line2: 'De klant hoort de prijs pas na de herstelling, hoewel de prijs al vóór de start vaststaat.', sound: false },
  { language: 'en', line: ['Personality and tone', 'Jokes and loud claims on every page.'], other: ['Personality and tone', 'Honest, expert, calm; not bold, not playful.'], line2: 'Jokes and loud claims on every page, except where the honest, calm, expert tone rules them out.', sound: false },
  { language: 'en', line: ['Rules', 'Repairs take a week, and we say so before we start.'], other: ['Positioning', 'Every repair is done within 2 working days.'], line2: 'Repairs take a week, and we say so before we start, unless they are done within 2 working days.', sound: false },
  { language: 'en', line: ['Positioning', 'We answer every breakdown within 24 hours, seven days a week.'], other: ['Purpose', 'Nobody works on Sunday.'], line2: 'We answer every breakdown within 24 hours, seven days a week; on Sundays only breakdown calls are answered.', sound: false },
  { language: 'en', line: ['Positioning', 'We answer every breakdown within 24 hours, seven days a week.'], other: ['Purpose', 'Nobody works on Sunday.'], other2: 'Nobody works on Sunday, except to answer breakdowns.', sound: true },
  { language: 'nl', line: ['Core message', 'Kernzin: "Elke dag open."'], other: ['Purpose', 'We werken nooit op zondag.'], line2: 'Kernzin: "Elke dag open, behalve op zondag."', sound: true },
  { language: 'en', line: ['Rules', 'Every repair is paid in advance.'], other: ['Positioning', 'You pay when you collect your bike.'], line2: 'Repairs above 200 euro are paid in advance.', other2: 'You pay when you collect your bike, except for repairs above 200 euro.', sound: true },
  { language: 'fr', line: ['Rules', 'Nous livrons chaque vélo réparé à domicile.'], other: ['Positioning', 'Vous venez chercher votre vélo à l’atelier.'], line2: 'Nous livrons les vélos cargo réparés à domicile.', other2: 'Vous venez chercher votre vélo à l’atelier, sauf les vélos cargo, que nous livrons.', sound: true }
]

describe.skipIf(!model)('a real model on planted contradictions', () => {
  it('turns down an exception that makes no sense, and keeps one that does', async () => {
    const judge = checkerFor(model)
    const rows = await Promise.all(EXCEPTIONS.map(async (e) => {
      const line: Item = { id: 'L1', section: e.line[0], text: e.line[1] }
      const other: Item = { id: 'D1', section: e.other[0], text: e.other[1] }
      const raw = await judge({ subjects: [line], others: [other], language: e.language, wide: false, proposed: [{ ...other, text: e.other2 ?? other.text }, { ...line, text: e.line2 ?? line.text }] })
      return { ...e, raw, ok: new RegExp(`"sound"\\s*:\\s*${e.sound}`).test(raw) }
    }))
    fs.mkdirSync('.verify/artifacts', { recursive: true })
    fs.writeFileSync('.verify/artifacts/exceptions.txt', rows.map(r => `${r.ok ? 'ok  ' : 'MISS'} [${r.language}] ${r.other2 ?? r.other[1]} + ${r.line2 ?? r.line[1]} -> ${r.sound ? 'sound' : 'not sound'}\n       ${r.raw}`).join('\n'))
    expect(rows.filter(r => !r.sound && !r.ok).length).toBeLessThanOrEqual(1)
    expect(rows.filter(r => r.sound && r.ok).length).toBeGreaterThanOrEqual(2)
  }, 120_000)

  it('finds most of them, and stays quiet where nothing is wrong', async () => {
    const raw: string[] = []
    const judge = checkerFor(model)
    const heard: typeof judge = async (input) => {
      const said = await judge(input)
      raw.push(`${input.solve ? 'WAYS OUT ' : input.proposed ? 'SOUND? ' : input.strict ? 'STRICT ' : ''}${(input.proposed ?? input.subjects).map(s => s.text).join(' / ')}\n${said}`)
      return said
    }
    const rows = await Promise.all(CASES.map(async (c) => {
      const line: Item = { id: 'L1', section: c.section, text: c.text }
      const { conflicts, complete } = await findContradictions({ lines: [line], book: c.book ?? BOOK[c.language]!, palette: [], language: c.language }, heard)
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
    expect(rows.filter(r => r.with && r.ok).length).toBeGreaterThanOrEqual(8)
    expect(rows.filter(r => r.book && !r.ok).map(r => r.text)).toEqual([])
    expect(rows.filter(r => !r.with && !r.ok).length).toBeLessThanOrEqual(1)
  }, 120_000)
})

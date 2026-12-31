import { describe, expect, it } from 'vitest'
import { contradictionPrompt, findContradictions, parseContradictions } from '../../server/interview/contradict'
import type { Item, Judge } from '../../server/interview/contradict'

const book: Item[] = [
  { id: 'D4', section: 'Purpose', text: 'Nobody works on Sunday.' },
  { id: 'D9', section: 'Personality and tone', text: 'At most 8 words per sentence, no exclamation marks. Never: cheap, solution.' }
]
const line = (text: string, section = 'Core message', more: Partial<Item> = {}): Item => ({ id: 'L1', section, text, ...more })
const count = async (lines: Item[], palette: string[] = [], language = 'en', b = book) => (await findContradictions({ lines, book: b, palette, language }, null)).conflicts

describe('what a script can count', () => {
  it('a core line that breaks the tone rules is named with the rule', async () => {
    expect(await count([line('Core line: "We bring back every bike that you ever thought was lost."')])).toEqual([{ ids: ['D9', 'L1'], why: 'One sentence has 11 words, and the limit is 8.', options: [] }])
    expect((await count([line('Core line: "Repair first!"')]))[0]!.why).toMatch(/exclamation/)
    expect((await count([line('Core line: "Cheap, and done today."')], [], 'nl'))[0]!.why).toBe('De ene gebruikt het woord “cheap”, de andere sluit dat uit.')
  })
  it('only what the brand would say counts, and a rule with an exception is left to a reader', async () => {
    expect(await count([line('The core line is short and it is on every page that we make for customers.')])).toEqual([])
    expect(await count([line('Core line: "Repair first. Then replace."')])).toEqual([])
    const soft = [{ id: 'D9', section: 'Personality and tone', text: 'No exclamation marks except in a thank-you.' }]
    expect(await count([line('After a repair: "Thank you!"')], [], 'en', soft)).toEqual([])
  })
  it('a colour outside the palette, in a new line only', async () => {
    const old = [{ id: 'D2', section: 'Colour', text: 'Blue #0000FF for links.' }]
    expect(await count([line('Copper #b5532b fills 10%, red #FF0000 never.', 'Colour')], ['#B5532B'], 'en', old)).toMatchObject([{ ids: ['L1'], why: '#FF0000 is not in the palette.' }])
  })
})

const found = (over: object = {}) => JSON.stringify({ found: [{
  ids: ['L1', 'D4'], verdict: 'conflict', quotes: { L1: 'every day', D4: 'Nobody works on Sunday' }, why: 'Sunday is a day too.',
  options: [{ keep: 'D4', changes: [{ id: 'L1', text: 'We come Monday to Saturday.' }] }, { keep: 'L1', changes: [{ id: 'D4', text: 'Somebody is on call on Sunday.' }] }], ...over
}] })

describe('what a model says', () => {
  const items = [...book, line('We come every day.')]
  it('is kept when it names real decisions and quotes them', () => {
    expect(parseContradictions(`Here:\n${found()}`, items)).toMatchObject([{ ids: ['L1', 'D4'], options: [{ keep: 'D4' }, { keep: 'L1' }] }])
  })
  it('is dropped when it is a tension, an unknown decision, an invented quote or only about the book', () => {
    for (const over of [{ verdict: 'tension' }, { ids: ['L1', 'D99'] }, { quotes: { L1: 'every day', D4: 'closed on Sunday' } }, { quotes: { L1: 'every day' } }, { ids: ['D4'] }]) expect(parseContradictions(found(over), items)).toEqual([])
    expect(parseContradictions('I found nothing.', items)).toBeNull()
  })
  it('never shows our own name for a new line, and offers the same text once', () => {
    const same = { id: 'L1', text: 'We come Monday to Saturday.' }
    const options = [{ keep: 'D4', changes: [same] }, { keep: 'both', changes: [same] }, { keep: 'L1', changes: [{ id: 'D4', text: 'As L1 says.' }] }]
    expect(parseContradictions(found({ why: 'L1 belooft zondag, D4 niet.', options }), items, 'nl')).toEqual([{ ids: ['L1', 'D4'], why: 'De nieuwe regel belooft zondag, D4 niet.', options: [{ keep: 'D4', changes: [same] }] }])
  })
  it('a line that contradicts itself has a way out for each of its halves', () => {
    const options = ['We come on Sunday.', 'We do not come on Sunday.'].map(text => ({ keep: 'both', changes: [{ id: 'L1', text }] }))
    expect(parseContradictions(found({ ids: ['L1'], quotes: { L1: 'every day' }, options }), items)![0]!.options).toHaveLength(2)
  })
  it('keeps them when the model says it keeps the line itself, and one unreadable option does not take the rest along', () => {
    const options = [{ keep: 'L1', changes: [{ id: 'L1', text: 'We come on Sunday.' }] }, { keep: 'L1', changes: [] }, 'nothing', { keep: 'both', changes: [{ id: 'L1', text: 'We do not come on Sunday.' }] }]
    expect(parseContradictions(found({ ids: ['L1'], quotes: { L1: 'every day' }, options }), items)![0]!.options.map(o => o.keep)).toEqual(['both', 'both'])
    expect(parseContradictions(found({ options: [{ keep: 'D4', changes: [] }, { keep: 'L1', changes: [{ id: 'D4', text: 'Somebody is on call on Sunday.' }] }] }), items)![0]!.options).toHaveLength(1)
  })
  it('offers no solution that rewords a locked decision, the one it keeps, or with a placeholder', () => {
    const locked = [{ ...book[0]!, locked: true }, book[1]!, items[2]!]
    expect(parseContradictions(found(), locked)![0]!.options.map(o => o.keep)).toEqual(['D4'])
    const bad = [{ keep: 'D4', changes: [{ id: 'D4', text: 'x' }] }, { keep: 'both', changes: [{ id: 'L1', text: 'We come [when].' }] }, { keep: 'both', changes: [{ id: 'D9', text: 'x' }] }]
    expect(parseContradictions(found({ options: bad }), items)![0]!.options).toEqual([])
  })
})

describe('the comparison of a topic', () => {
  it('reads each new line against the book and the later lines, once more as a whole, and names a pair once', async () => {
    const asked: string[] = []
    const judge: Judge = async (input) => {
      asked.push(`${input.wide ? 'wide ' : ''}${input.subjects.map(s => s.id)} | ${input.others.map(o => o.id)}`)
      return input.wide ? '{"found":[]}' : found()
    }
    const lines = [line('We come every day.'), { ...line('We answer every day.'), id: 'L2' }]
    const result = await findContradictions({ lines, book, palette: [], language: 'en' }, judge)
    expect(asked).toEqual(['L1 | D4,D9,L2', 'L2 | D4,D9', 'wide L1,L2 | D4,D9'])
    expect(result).toMatchObject({ complete: true, conflicts: [{ ids: ['D4', 'L1'] }] })
  })
  it('a part that fails leaves the rest standing, and says so; a count takes its solutions from the model', async () => {
    const lines = [line('Core line: "Cheap every day."')]
    const judge: Judge = async (input) => {
      if (input.wide) throw new Error('timeout')
      return found({ ids: ['L1', 'D9'], quotes: { L1: 'Cheap', D9: 'Never: cheap' }, options: [{ keep: 'D9', changes: [{ id: 'L1', text: 'Core line: "Fair every day."' }] }] })
    }
    expect(await findContradictions({ lines, book, palette: [], language: 'en' }, judge)).toEqual({ complete: false, conflicts: [{ ids: ['D9', 'L1'], why: 'One uses the word “cheap”, and the other rules it out.', options: [{ keep: 'D9', changes: [{ id: 'L1', text: 'Core line: "Fair every day."' }] }] }] })
  })
  it('asks once more for a way out when there is none, and only about what may change', async () => {
    const asked: string[] = []
    const judge = (second: string): Judge => async (input) => {
      if (!input.solve) return input.wide ? '{"found":[]}' : found({ options: [] })
      asked.push(contradictionPrompt(input))
      return second
    }
    const run = (second: string, b = book) => findContradictions({ lines: [line('We come every day.')], book: b, palette: [], language: 'en' }, judge(second))
    const way = { keep: 'D4', changes: [{ id: 'L1', text: 'We come Monday to Saturday.' }] }
    expect((await run(JSON.stringify({ options: [way, { keep: 'L1', changes: [{ id: 'L1', text: 'x' }] }] }))).conflicts[0]!.options).toEqual([way])
    expect(asked).toHaveLength(1)
    expect(asked[0]).toMatch(/Sunday is a day too\.[^]*may change only for: L1, D4\./)
    // No answer: the conflict stands, without a way out, and the comparison itself was complete.
    expect(await run('Sorry.')).toMatchObject({ complete: true, conflicts: [{ options: [] }] })
    await run('{}', [{ ...book[0]!, locked: true }, book[1]!])
    expect(asked.at(-1)).toMatch(/may change only for: L1\./)
  })
  it('offers an exception only when a second reading finds it sound', async () => {
    const both = { keep: 'both', changes: [{ id: 'L1', text: 'We come every day, although not on Sunday.' }] }
    const one = { keep: 'D4', changes: [{ id: 'L1', text: 'We come Monday to Saturday.' }] }
    const asked: string[] = []
    const run = async (verdict: string, options: object[] = [one, both]) => (await findContradictions({ lines: [line('We come every day.')], book, palette: [], language: 'en' }, async (input) => {
      if (input.proposed) {
        asked.push(contradictionPrompt(input))
        if (verdict === 'throw') throw new Error('timeout')
        return verdict
      }
      return input.wide || input.solve ? '{}' : found({ options })
    })).conflicts[0]!.options.map(o => o.keep)
    expect(await run('{"why":"Sunday is excepted.","sound":true}')).toEqual(['D4', 'both'])
    expect(asked[0]).toMatch(/They would then read:\nD4 \[Purpose\] Nobody works on Sunday\.\nL1 \[Core message\] We come every day, although not on Sunday\./)
    expect(await run('{"why":"It says both opposites.","sound":false}')).toEqual(['D4'])
    // No clear answer is no yes, and the comparison itself still stands.
    for (const unclear of ['throw', 'Perhaps.', '{"sound":"yes"}']) expect(await run(unclear)).toEqual(['D4'])
    asked.length = 0
    expect(await run('{"sound":false}', [one])).toEqual(['D4'])
    expect(asked).toEqual([])
  })
  it('reads what Haiku 5.5 really answered: a section in brackets before the text, and ways out in the form of a finding', async () => {
    const items: Item[] = [{ id: 'D1', section: 'Purpose', text: 'Nous ne vendons jamais de vélo neuf.' }, { id: 'L1', section: 'Imagery', text: 'Les photos montrent les vélos neufs que nous vendons.' }]
    const said = (l1: string, d1: string) => JSON.stringify({ found: [{ ids: ['L1', 'D1'], verdict: 'conflict', quotes: { L1: items[1]!.text, D1: items[0]!.text }, why: 'Les photos montrent des vélos neufs vendus.', options: [{ keep: 'D1', changes: [{ id: 'L1', text: l1 }] }, { keep: 'L1', changes: [{ id: 'D1', text: d1 }] }] }] })
    const first = parseContradictions(said('[Imagery] Les photos montrent les vélos que nous réparons.', '[Purpose] Nous vendons des vélos neufs.'), items, 'fr')![0]!
    expect(first.options.map(o => o.changes[0]!.text)).toEqual(['Les photos montrent les vélos que nous réparons.', 'Nous vendons des vélos neufs.'])
    // Any other text in brackets is still a placeholder.
    expect(parseContradictions(said('[Purpose] Les photos montrent [quoi].', 'Nous vendons [quoi].'), items, 'fr')![0]!.options).toEqual([])
    const judge: Judge = async input => (input.wide ? '{"found":[]}' : input.solve ? said('Les photos ne montrent pas de vélos neufs à vendre.', 'Nous vendons des vélos neufs.') : said('[quoi]', '[quoi]'))
    const { conflicts } = await findContradictions({ lines: [items[1]!], book: [items[0]!], palette: [], language: 'fr' }, judge)
    expect(conflicts[0]!.options.map(o => o.keep)).toEqual(['D1', 'L1'])
  })
  it('a line of two statements can always be kept in half', async () => {
    const judge: Judge = async input => (input.solve || input.wide ? '{}' : found({ ids: ['L1'], quotes: { L1: 'never text' }, options: [] }))
    const ways = async (text: string) => (await findContradictions({ lines: [line(text, 'Colour')], book: [], palette: [], language: 'en' }, judge)).conflicts[0]!.options.map(o => o.changes[0]!.text)
    expect(await ways('Ochre is never text on Ink; ochre may be text on Ink.')).toEqual(['Ochre is never text on Ink.', 'Ochre may be text on Ink.'])
    expect(await ways('Ochre is never text and always text.')).toEqual([])
  })
  it('the prompt holds the texts and asks for pairs', () => {
    expect(contradictionPrompt({ subjects: [line('A.')], others: book, language: 'nl', wide: false })).toMatch(/Language of the decisions: nl[^]*L1 \[Core message\] A\.[^]*D4 \[Purpose\][^]*one pair at a time/)
  })
})

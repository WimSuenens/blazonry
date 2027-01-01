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
  it('the sentence on what the company does counts as said, without quotation marks', async () => {
    const long = 'We help you find the right wood for your project from our own sawmill and timber yard in Lennik.'
    const rule = (text: string) => [line(text, 'Personality and tone')]
    const purpose = (said: boolean): Item[] => [{ id: 'D1', section: 'Purpose', text: long, said }]
    expect(await count(rule('A sentence has at most 18 words.'), [], 'en', purpose(true))).toMatchObject([{ ids: ['D1', 'L1'], why: 'One sentence has 19 words, and the limit is 18.' }])
    for (const text of ['Een zin telt hooguit 18 woorden.', 'Nooit een zin van meer dan 18 woorden.', 'Hoogstens 18 woorden per zin.', 'Une phrase compte au plus 18 mots.']) expect(await count(rule(text), [], 'nl', purpose(true)), text).toHaveLength(1)
    expect(await count(rule('A sentence has at most 19 words.'), [], 'en', purpose(true))).toEqual([])
    expect(await count(rule('A sentence has at most 18 words.'), [], 'en', purpose(false))).toEqual([])
    // An exception lifts only the rule it belongs to.
    for (const [text, n] of [['Sentences under 18 words, no exclamation marks except in a thank-you.', 1], ['At most 18 words per sentence. Only the owner may allow an exception.', 1], ['At most 18 words per sentence, except in a contract.', 0], ['At most 18 words per sentence. Except in a contract.', 0], ['Except in a contract a sentence has at most 18 words.', 0]] as const) expect(await count(rule(text), [], 'en', purpose(true)), text).toHaveLength(n)
    // A core line in quotation marks is only what stands between them.
    expect(await count([line('The core line on every page and every van that we have is "Repair first."', 'Core message', { said: true })])).toEqual([])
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
      if (input.strict || input.added) return '{"clash":false,"new":false}'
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
  it('a way out of a count is offered only when the count agrees', async () => {
    const D9 = [{ id: 'D9', section: 'Personality and tone', text: 'At most 8 words per sentence.' }]
    const lines = [line('We bring back every bike that you ever thought was lost.', 'Purpose', { said: true })]
    const way = (text: string) => ({ keep: 'D9', changes: [{ id: 'L1', text }] })
    const run = async (first: string, second: string) => (await findContradictions({ lines, book: D9, palette: [], language: 'en' }, async input => (input.wide
      ? '{"found":[]}'
      : input.solve ? JSON.stringify({ options: [way(second)] }) : found({ ids: ['L1', 'D9'], quotes: { L1: 'every bike', D9: '8 words' }, options: [way(first)] })))).conflicts[0]!.options
    const tooLong = 'We bring back every bike you thought was lost.'
    expect(await run('We bring back every bike.', tooLong)).toEqual([way('We bring back every bike.')])
    expect(await run(tooLong, 'We save every bike.')).toEqual([way('We save every bike.')])
    expect(await run(tooLong, tooLong)).toEqual([])
  })
  it('asks one narrow question about a tension, and about a logo next to a rule for images', async () => {
    const LOGO = { id: 'D3', section: 'Logo', text: 'A sawn log with three growth rings.' }
    const rule = line('Photos of the yard. Never an illustration of wood.', 'Imagery')
    const asked: string[] = []
    const run = async (strict: string, first = '{"found":[]}', b: Item[] = [LOGO], l = rule) => {
      asked.length = 0
      return findContradictions({ lines: [l], book: b, palette: [], language: 'en' }, async (input) => {
        // The same question about a way out: that one is fine here.
        if (input.strict && ![...b, l].every(i => [...input.others, ...input.subjects].some(x => x.text === i.text) || i.id === 'D9')) return '{"clash":false}'
        if (input.strict) asked.push([...input.others, ...input.subjects].map(i => i.id).join())
        return input.strict ? strict : input.solve ? '{"options":[{"keep":"D3","changes":[{"id":"L1","text":"Never an illustration of wood, except the logo."}]}]}' : first
      })
    }
    const yes = '{"asks":"a drawn log","forbids":"drawn wood","why":"L1 rules out the log that the logo draws.","clash":true}'
    expect(await run(yes)).toEqual({ complete: true, conflicts: [{ ids: ['D3', 'L1'], why: 'The new line rules out the log that the logo draws.', options: [{ keep: 'D3', changes: [{ id: 'L1', text: 'Never an illustration of wood, except the logo.' }] }] }] })
    expect(asked).toEqual(['D3,L1'])
    expect(await run('{"why":"A general ban.","clash":false}')).toEqual({ complete: true, conflicts: [] })
    expect(await run('Perhaps.')).toEqual({ complete: false, conflicts: [] })
    await run(yes, undefined, [LOGO], line('Photos of the yard, in daylight.', 'Imagery'))
    expect(asked).toEqual([])
    // A tension keeps the ways out it came with; a conflict is not asked about again.
    const tension = found({ verdict: 'tension' })
    expect((await run('{"why":"Sunday is a day.","clash":true}', tension, book, line('We come every day.'))).conflicts).toMatchObject([{ ids: ['D4', 'L1'], why: 'Sunday is a day.', options: [{ keep: 'D4' }, { keep: 'L1' }] }])
    expect(asked).toEqual(['D4,L1'])
    await run(yes, found(), book, line('We come every day.'))
    expect(asked).toEqual([])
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
  it('takes away a new text that still clashes, and asks once more with the reason', async () => {
    const other = { keep: 'L1', changes: [{ id: 'D4', text: 'Somebody works every day.' }] }
    const way = (text: string) => ({ keep: 'D4', changes: [{ id: 'L1', text }] })
    const asked: string[] = []
    const run = async (again: string, stillClashes = (text: string) => text.includes('seven days')) => {
      asked.length = 0
      return (await findContradictions({ lines: [line('We come every day.')], book, palette: [], language: 'en' }, async (input) => {
        if (input.solve) asked.push(contradictionPrompt(input))
        if (input.solve) return JSON.stringify({ options: [way(again), other] })
        if (input.strict) return JSON.stringify({ why: 'Seven days hold a Sunday.', clash: input.subjects.some(i => stillClashes(i.text)) })
        return input.wide ? '{"found":[]}' : found({ options: [way('We come seven days a week.'), other] })
      })).conflicts[0]!.options
    }
    // The good one stays, the bad one is replaced, and the one that is kept is not offered twice.
    expect(await run('We come Monday to Saturday.')).toEqual([other, way('We come Monday to Saturday.')])
    expect(asked).toHaveLength(1)
    expect(asked[0]).toContain('turned down:\n- We come seven days a week. (Seven days hold a Sunday.)')
    // Wrong twice is not offered, and it is asked once more only.
    expect(await run('We are there seven days.')).toEqual([other])
    expect(asked).toHaveLength(1)
    // Nothing turned down: no extra question.
    expect(await run('x', () => false)).toEqual([way('We come seven days a week.'), other])
    expect(asked).toEqual([])
  })
  it('takes away a new text with a number or a fact that nobody decided', async () => {
    const way = (text: string, keep = 'D4') => ({ keep, changes: [{ id: keep === 'D4' ? 'L1' : 'D4', text }] })
    const asked: string[] = []
    const run = async (first: object[], again: object[] = [], b = book) => {
      asked.length = 0
      return (await findContradictions({ lines: [line('We come every day before 9.')], book: b, palette: [], language: 'en' }, async (input) => {
        if (input.solve) asked.push(contradictionPrompt(input))
        if (input.solve) return JSON.stringify({ options: again })
        if (input.added) return JSON.stringify(input.added.some(i => i.text.includes('van')) ? { added: 'a van', new: true } : { added: '', new: false })
        if (input.strict) return '{"clash":false}'
        if (input.proposed) return '{"sound":true}'
        return input.wide ? '{"found":[]}' : found({ options: first })
      })).conflicts[0]!.options
    }
    const good = way('We come Monday to Saturday before 9.')
    expect(await run([way('We come with a van, Monday to Saturday.')], [good])).toEqual([good])
    expect(asked[0]).toContain('(Nobody decided this: a van.)')
    expect(await run([way('We come Monday to Saturday before 10.')], [good])).toEqual([good])
    expect(asked[0]).toContain('(It holds 10, and no decision does.)')
    // Also in an exception. A number of another decision of the book is decided, and a colour is not a number.
    expect(await run([good, way('Nobody works on Sunday, except for jobs above 200 euro.', 'both')])).toEqual([good])
    const more = [...book, { id: 'D12', section: 'Rules', text: 'Jobs above 200 euro are paid in advance.' }]
    expect((await run([good, { keep: 'both', changes: [{ id: 'D4', text: 'Nobody works on Sunday, except for jobs above 200 euro.' }] }], [], more)).map(o => o.keep)).toEqual(['D4', 'both'])
    expect((await run([way('We come Monday to Saturday in #F6F1E7.')])).length).toBe(1)
    expect(asked).toEqual([])
  })
  it('a limit of words may give way to the longer sentence that was counted', async () => {
    const limit = [{ id: 'D9', section: 'Personality and tone', text: 'At most 8 words per sentence.' }]
    const way = { keep: 'L1', changes: [{ id: 'D9', text: 'At most 11 words per sentence.' }] }
    const { conflicts } = await findContradictions({ lines: [line('Core line: "We bring back every bike that you ever thought was lost."')], book: limit, palette: [], language: 'en' }, async input => (input.solve ? JSON.stringify({ options: [way] }) : '{"found":[]}'))
    expect(conflicts[0]!.options).toEqual([way])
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

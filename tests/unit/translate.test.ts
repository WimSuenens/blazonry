import { describe, expect, it } from 'vitest'
import { SECTIONS, addDecision, approveDecisions, checkText, decisionsOf, facts, serializeDoc, setList, skeleton, translateDoc } from '../../server/interview/brand'
import { languageChange, lost, namesIn, parseTexts, translateBook } from '../../server/interview/translate'

const answer = (texts: Record<string, string>) => JSON.stringify({ texts: Object.entries(texts).map(([id, text]) => ({ id, text })) })

function book() {
  const doc = skeleton('Houtloods', 'en')
  SECTIONS.forEach((section, i) => addDecision(doc, section, `Line ${i + 1} of the book.`, i + 1))
  setList(doc, 'colours', [{ role: 'background', name: 'Sawdust', hex: '#F4EFE6' }, { role: 'text', name: 'Dark oak', hex: '#2B1D14' }])
  return doc
}

describe('what a translation may not lose', () => {
  const names = ['Houtloods', 'Sawdust']
  it('takes the same line in another language, with another decimal mark', () => {
    expect(lost('Text on Sawdust #F4EFE6 reaches 14.2:1.', 'Tekst op Sawdust #f4efe6 haalt 14,2:1.', names)).toEqual([])
  })
  it.each([
    ['a number', 'At most 18 words.', 'Hoogstens achttien woorden.', 'numbers'],
    ['a number that is new', 'We call back.', 'We bellen terug binnen 2 uur.', 'numbers'],
    ['a colour', 'Use #F4EFE6.', 'Gebruik #F4EFE7.', 'colour values'],
    ['a name', 'Sawdust fills the page.', 'Zaagsel vult de pagina.', '"Sawdust" is gone'],
    ['its form', 'We call back.', 'We bellen [naam] terug.', 'placeholder'],
    ['everything', 'We call back.', ' ', 'empty']
  ])('refuses one that loses %s', (_what, source, translation, problem) => {
    expect(lost(source, translation, names).join(' ')).toContain(problem)
  })
  it('knows the names of the book', () => {
    expect(namesIn(book())).toEqual(['Houtloods', 'Sawdust', 'Dark oak'])
  })
})

describe('asking for a translation', () => {
  const lines = (to: string) => Object.fromEntries(SECTIONS.map((_, i) => [`D${i + 1}`, `${to} ${i + 1}.`]))

  it('reads an answer with text around it, and nothing from one that is not JSON', () => {
    expect([...parseTexts(`Here:\n${answer({ D1: 'Een  \n regel.', x: 'weg' })}\nDone`)]).toEqual([[1, 'Een regel.']])
    expect(parseTexts('sorry').size).toBe(0)
  })
  it('asks once when every line holds', async () => {
    let calls = 0
    const done = await translateBook(book(), 'nl', async () => (calls++, answer(lines('Regel'))))
    expect(calls).toBe(1)
    expect(done[0]).toEqual({ n: 1, section: 'Purpose', text: 'Line 1 of the book.', translation: 'Regel 1.' })
  })
  it('asks again for the lines that lost something, and leaves those that still do to the owner', async () => {
    const asked: string[] = []
    const done = await translateBook(book(), 'nl', async (messages) => {
      asked.push(messages.at(-1)!.content)
      return asked.length === 1 ? answer({ ...lines('Regel'), D2: 'Regel twee.', D3: 'Regel drie.' }) : answer({ D1: 'Ongevraagd 1.', D2: 'Regel 2.', D3: 'Nog steeds drie.' })
    })
    expect(asked).toHaveLength(2)
    expect(asked[1]).toMatch(/- D2: .*\n- D3: /)
    expect(done.slice(0, 3).map(d => d.translation)).toEqual(['Regel 1.', 'Regel 2.', null])
  })
})

describe('the book in another language', () => {
  const dutch = new Map(SECTIONS.map((_, i) => [i + 1, `Regel ${i + 1} van het boek.`]))

  it('is one new version of an approved book, and every line that changed is a draft', () => {
    const doc = book()
    approveDecisions(doc, 'all')
    translateDoc(doc, 'nl', dutch, 'the language is Dutch, it was English')
    expect(facts(doc)).toMatchObject({ language: 'nl', status: 'draft', version: 2 })
    expect(decisionsOf(doc).every(d => d.status === 'draft' && d.text.startsWith('Regel'))).toBe(true)
    const text = serializeDoc(doc)
    expect(text.match(/^- v\d.*$/gm)).toEqual([expect.stringMatching(/^- v2 \(.+\): the language is Dutch, it was English$/)])
    expect(checkText(text).issues).toEqual([])
  })
  it('says what changed in the new language', () => {
    expect(languageChange('nl', 'en')).toBe('de taal is Nederlands, het was Engels')
    expect(languageChange('fr', 'nl')).toBe('la langue est français, c\'était néerlandais')
    expect(languageChange('en', 'nl')).toBe('the language is English, it was Dutch')
  })
  it('keeps the approval of a line that reads the same, and the version of a draft', () => {
    const doc = book()
    approveDecisions(doc, [1, 2])
    translateDoc(doc, 'nl', new Map([...dutch, [1, 'Line 1 of the book.']]), 'x')
    expect(decisionsOf(doc).filter(d => d.status === 'approved').map(d => d.n)).toEqual([1])
    expect(facts(doc).version).toBe(1)
  })
})

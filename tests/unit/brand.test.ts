import fs from 'node:fs'
import { describe, expect, it } from 'vitest'
import { addDecision, approveDecisions, checkText, decisionsOf, editDecision, facts, highestNumber, parseDoc, removeDecision, serializeDoc, setList, setScalar, skeleton, syncStatus } from '../../server/interview/brand'

// This repository's own brand book is a real, approved example of the format.
const own = fs.readFileSync('branding/brand.md', 'utf8')

describe('brand.md, read and written', () => {
  it('writes back exactly what it read', () => {
    const { doc, issues } = parseDoc(own)
    expect(issues).toEqual([])
    expect(serializeDoc(doc)).toBe(own)
  })

  it('keeps text the format ignores: other lines, extra headings, comments, spaces after a heading', () => {
    const text = `---\n# a comment\nformat: 1\nstatus: draft\nversion: 1\nlanguage: en\nname: "X: Y"\nowner_note: kept\n---\nBefore the headings.\n## Purpose  \nSome prose.\n- D3 [draft] Counted line.\n\n## Extra\nstays\n## Changes\nnothing yet`
    const { doc } = parseDoc(text)
    expect(serializeDoc(doc)).toBe(text)
  })

  it('knows the facts of the book', () => {
    const f = facts(parseDoc(own).doc)
    expect(f).toMatchObject({ name: 'Blazonry', language: 'en', status: 'approved', version: 3 })
    expect(f.colours.map(c => c.role)).toContain('primary')
    expect(f.fonts[0]).toMatchObject({ family: 'Fraunces', fallback: 'serif' })
  })

  it('passes the checks of the format for the real book and for a new one', () => {
    expect(checkText(own).issues).toEqual([])
    expect(checkText(serializeDoc(skeleton('Bike shop', 'en'))).issues).toEqual([])
  })
})

describe('the checks of the format', () => {
  const draft = (body: string, front = '') => `---\nformat: 1\nstatus: draft\nversion: 1\nlanguage: en\nname: X\n${front}---\n${body}`
  const sections = '## Purpose\n## Audience\n## Positioning\n## Personality and tone\n## Core message\n## Rules\n## Naming\n## Logo\n## Colour\n## Type\n## Imagery\n## Changes\n'
  const messages = (text: string) => checkText(text).issues.map(i => `${i.line}: ${i.message}`)

  it('names every missing or misplaced piece, with its line', () => {
    expect(messages('no front matter')[0]).toMatch(/^1: the file must start/)
    expect(messages(draft('## Purpose\n'))).toContain('1: heading "## Audience" is missing')
    expect(messages(draft(sections.replace('## Audience\n', '')))).toContain('1: heading "## Audience" is missing')
    expect(messages(draft('## Audience\n## Purpose\n' + sections.split('\n').slice(2).join('\n')))).toContain('1: headings are out of order; the order is Purpose, Audience, Positioning, Personality and tone, Core message, Rules, Naming, Logo, Colour, Type, Imagery, Changes')
  })

  it('refuses a malformed or repeated decision and a decision under Changes', () => {
    expect(messages(draft('## Purpose\n- D1 [done] Text\n' + sections.split('\n').slice(1).join('\n')))).toContain('9: malformed decision line; expected: - D<n> [draft|approved] <text>')
    expect(messages(draft('## Purpose\n- D1 [draft] A\n- D1 [draft] B\n' + sections.split('\n').slice(1).join('\n')))).toContain('10: decision D1 appears twice')
    expect(messages(draft(sections + '- D2 [draft] late\n'))).toContain('20: decision D2 is not under one of the 11 sections above Changes')
  })

  it('holds status and version to the lines', () => {
    const allApproved = draft(sections.replace('## Purpose\n', '## Purpose\n- D1 [approved] A\n')).replace('status: draft', 'status: approved')
    expect(messages(allApproved).join()).toContain('"Audience" has no decision')
    expect(messages(draft(sections, 'colours:\n  - role: text\n    name: Ink\n    hex: "#000000"\n'))).toContain('1: colours needs a "background" role')
    expect(messages(draft(sections).replace('version: 1', 'version: 2'))).toContain('1: version is 2, so the last line under Changes must be v2')
    expect(messages(draft(sections, 'colours:\n  - role: text\n    name: Ink\n    hex: red\n')).join('\n')).toContain('hex must be #RRGGBB')
  })
})

describe('changing a book', () => {
  it('adds a draft decision under its section and keeps the book valid', () => {
    const doc = skeleton('Bike shop', 'en')
    addDecision(doc, 'Purpose', 'Repairs bicycles that can still be saved.', 1)
    addDecision(doc, 'Purpose', '60% of customers return within a year.', 2)
    addDecision(doc, 'Audience', 'City cyclists in Ghent aged 25 to 55.', 3)
    const text = serializeDoc(doc)
    expect(text).toContain('## Purpose\n- D1 [draft] Repairs bicycles that can still be saved.\n- D2 [draft] 60% of customers return within a year.\n\n## Audience\n- D3 [draft]')
    expect(checkText(text).issues).toEqual([])
    expect(highestNumber(doc)).toBe(3)
  })

  it('keeps the front matter in step: status, name, colours', () => {
    const doc = skeleton('Bike shop', 'nl')
    setScalar(doc, 'name', 'Spokes')
    setList(doc, 'colours', [{ role: 'background', name: 'Paper', hex: '#F5F2EA' }, { role: 'text', name: 'Ink', hex: '#1A1B22' }])
    setList(doc, 'fonts', [{ role: 'heading', family: 'Fraunces', licence: 'open', fallback: 'serif' }])
    expect(facts(doc)).toMatchObject({ name: 'Spokes', language: 'nl', colours: [{ role: 'background' }, { role: 'text', hex: '#1A1B22' }], fonts: [{ family: 'Fraunces', fallback: 'serif' }] })
    setList(doc, 'colours', [{ role: 'background', name: 'Paper', hex: '#FFFFFF' }, { role: 'text', name: 'Ink', hex: '#000000' }])
    expect(facts(doc).colours).toHaveLength(2)
    expect(serializeDoc(doc).match(/^colours:/gm)).toHaveLength(1)
    expect(checkText(serializeDoc(doc)).issues).toEqual([])
  })

  it('edits and removes drafts, and asks why before it touches an approved decision', () => {
    const doc = skeleton('Bike shop', 'en')
    addDecision(doc, 'Purpose', 'First.', 1)
    editDecision(doc, 1, 'Second.')
    expect(decisionsOf(doc)[0]!.text).toBe('Second.')
    removeDecision(doc, 1)
    expect(decisionsOf(doc)).toEqual([])
    const approved = parseDoc(own).doc
    expect(() => editDecision(approved, 1, 'x')).toThrow(/Say why/)
    expect(() => removeDecision(approved, 1)).toThrow(/Say why/)
    expect(() => editDecision(doc, 99, 'x')).toThrow(/does not exist/)
  })

  it('writes a decision as one line, and refuses what would break the file', () => {
    const doc = skeleton('Bike shop', 'en')
    addDecision(doc, 'Purpose', 'Two\nlines   become one.', 1)
    expect(decisionsOf(doc)[0]!.text).toBe('Two lines become one.')
    for (const bad of ['', '   ', '# Heading', '- D9 [draft] sneaky', 'x'.repeat(601)]) expect(() => addDecision(doc, 'Purpose', bad, 2)).toThrow()
    expect(() => addDecision(doc, 'Changes', 'x', 2)).toThrow()
    expect(() => addDecision(doc, 'Nowhere', 'x', 2)).toThrow()
  })

  it('turns a book that was approved back to draft when a decision is added', () => {
    const doc = parseDoc(own).doc
    expect(facts(doc).status).toBe('approved')
    addDecision(doc, 'Purpose', 'A new draft decision.', highestNumber(doc) + 1)
    expect(facts(doc).status).toBe('draft')
    syncStatus(doc)
    expect(checkText(serializeDoc(doc)).issues.map(i => i.message)).toEqual([])
  })
})

describe('approval', () => {
  const full = () => {
    const doc = skeleton('Bike shop', 'en')
    let n = 0
    for (const section of ['Purpose', 'Audience', 'Positioning', 'Personality and tone', 'Core message', 'Rules', 'Naming', 'Logo', 'Colour', 'Type', 'Imagery']) addDecision(doc, section, `Decision for ${section}.`, ++n)
    return doc
  }

  it('approves some decisions or all of them, and the front matter follows', () => {
    const doc = full()
    expect(approveDecisions(doc, [1, 2])).toEqual([1, 2])
    expect(decisionsOf(doc).filter(d => d.status === 'approved').map(d => d.n)).toEqual([1, 2])
    expect(facts(doc).status).toBe('draft')
    approveDecisions(doc, 'all')
    expect(facts(doc)).toMatchObject({ status: 'approved', version: 1 })
    expect(checkText(serializeDoc(doc)).issues).toEqual([])
  })

  it('refuses a decision that does not exist', () => {
    expect(() => approveDecisions(full(), [99])).toThrow(/does not exist/)
  })

  it('changing an approved decision of an approved book raises the version and says why under Changes', () => {
    const doc = full()
    approveDecisions(doc, 'all')
    editDecision(doc, 3, 'Positioning is now this.', 'The market changed.')
    expect(facts(doc)).toMatchObject({ status: 'draft', version: 2 })
    expect(decisionsOf(doc).find(d => d.n === 3)).toMatchObject({ status: 'draft', text: 'Positioning is now this.' })
    expect(serializeDoc(doc)).toMatch(/- v2 \(\d{4}-\d{2}-\d{2}\): D3 changed: The market changed\./)
    expect(checkText(serializeDoc(doc)).issues).toEqual([])
    // A second change before the next approval is the same version.
    editDecision(doc, 4, 'Tone is now this.', 'Same review.')
    expect(facts(doc).version).toBe(2)
    approveDecisions(doc, 'all')
    expect(facts(doc)).toMatchObject({ status: 'approved', version: 2 })
    expect(checkText(serializeDoc(doc)).issues).toEqual([])
  })

  it('writes the line under Changes in the language of the book', () => {
    for (const [language, changed, removed] of [['nl', 'D3 gewijzigd: Reden.', 'D20 verwijderd: Reden.'], ['fr', 'D3 modifiée : Reden.', 'D20 supprimée : Reden.'], ['fr-BE', 'D3 modifiée : Reden.', 'D20 supprimée : Reden.'], ['de', 'D3 changed: Reden.', 'D20 removed: Reden.']] as const) {
      const doc = full()
      setScalar(doc, 'language', language)
      addDecision(doc, 'Purpose', 'A second purpose line.', 20)
      approveDecisions(doc, 'all')
      editDecision(doc, 3, 'Positioning is now this.', 'Reden.')
      expect(serializeDoc(doc), language).toMatch(new RegExp(`- v2 \\(\\d{4}-\\d{2}-\\d{2}\\): ${changed}`))
      approveDecisions(doc, 'all')
      removeDecision(doc, 20, 'Reden.')
      expect(serializeDoc(doc), language).toContain(`): ${removed}`)
      expect(checkText(serializeDoc(doc)).issues).toEqual([])
    }
  })

  it('removing an approved decision follows the same rule', () => {
    const doc = full()
    addDecision(doc, 'Purpose', 'A second purpose line.', 20)
    approveDecisions(doc, 'all')
    removeDecision(doc, 20, 'It said the same twice.')
    // Nothing is left in draft, so the format's status rule keeps the book approved, at the new version.
    expect(facts(doc)).toMatchObject({ status: 'approved', version: 2 })
    expect(serializeDoc(doc)).toContain('D20 removed: It said the same twice.')
    expect(checkText(serializeDoc(doc)).issues).toEqual([])
  })

  it('an approved decision of a book that is still a draft goes back to draft without a new version', () => {
    const doc = full()
    approveDecisions(doc, [1])
    editDecision(doc, 1, 'Reworded.', 'Clearer.')
    expect(facts(doc).version).toBe(1)
    expect(decisionsOf(doc)[0]!.status).toBe('draft')
    expect(serializeDoc(doc)).not.toContain('v2')
  })
})

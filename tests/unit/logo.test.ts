import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { DatabaseSync } from 'node:sqlite'
import { decisionsOf, facts, serializeDoc } from '../../server/interview/brand'
import { briefOf, cleanLogo, directionIn, drawConcepts, inlineLogo, logoProblems, logoPrompt, parseConcepts, scriptedConcepts, withoutSheet } from '../../server/drawing/logo'
import { renderGuide } from '../../server/presentation/guide'
import { renderPresentation } from '../../server/presentation/render'
import { logoFiles, syncLogo } from '../../server/presentation/project-logo'
import { bundle } from '../../server/presentation/bundle'
import { migrate, createStore } from '../../server/utils/store'
import { fullBook } from './book-fixture'
import { loadPlugin, pluginScripts } from './plugin'

const PALETTE = ['#F6F1E7', '#1D1B16', '#9C3D1B', '#E3B02D']
const good = `<svg viewBox="0 0 200 60" role="img" aria-label="Bike shop"><title>Bike shop</title><text x="10" y="40" textLength="150" lengthAdjust="spacingAndGlyphs" font-family="Georgia, serif" font-size="30" fill="#1D1B16">Bike shop</text></svg>`
const scripts = pluginScripts(['check-showcase.mjs', 'check-logo.mjs', 'brand.mjs'])

describe('a logo file', () => {
  it('gets the namespace an image needs, and loses the prolog, the doctype and the comments', () => {
    const cleaned = cleanLogo(`<?xml version="1.0"?>\n<!DOCTYPE svg PUBLIC "x" "y">\n<!-- made in a tool -->\n${good}`)
    expect(cleaned.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox')).toBe(true)
    expect(cleaned).not.toMatch(/<\?xml|DOCTYPE|<!--/)
    expect(cleanLogo(cleaned)).toBe(cleaned)
  })

  it('passes the checks when it is plain', () => {
    expect(logoProblems(cleanLogo(good), PALETTE)).toEqual([])
  })

  it.each([
    ['a <style> element', good.replace('<title>', '<style>text{fill:red}</style><title>'), '<style>'],
    ['an <image>', good.replace('</svg>', '<image href="data:image/png;base64,AAAA"/></svg>'), '<image>'],
    ['a <use>', good.replace('</svg>', '<use href="#a"/></svg>'), '<use>'],
    ['a second <svg>', good.replace('</svg>', '<svg viewBox="0 0 1 1"/></svg>'), 'more than one'],
    ['a script', good.replace('</svg>', '<script>alert(1)</script></svg>'), 'script'],
    ['a colour outside the palette', good.replace('#1D1B16', '#FF0000'), 'not in the palette']
  ])('is refused with %s', (_why, svg, finding) => {
    expect(logoProblems(cleanLogo(svg), PALETTE).join(' ')).toContain(finding)
  })

  it('is refused above the size cap', () => {
    expect(logoProblems(cleanLogo(good.replace('</svg>', `<!-- ${'x'.repeat(10)} --><desc>${'x'.repeat(100_001)}</desc></svg>`)), PALETTE).join(' ')).toContain('larger than')
  })

  it('is placed in a page without a fixed size and aligned to the left', () => {
    const inline = inlineLogo(cleanLogo(good.replace('<svg ', '<svg width="200" height="60" class="x" ')))
    expect(inline).toMatch(/^<svg class="logo" xmlns/)
    expect(inline).not.toMatch(/\swidth=|\sheight=|class="x"/)
    expect(inline).toContain('preserveAspectRatio="xMinYMid meet"')
  })
})

describe('the sheet behind a drawn logo', () => {
  const sheet = (rect: string) => good.replace('<text', `${rect}<text`)

  it('goes when it covers the drawing in the background colour', () => {
    for (const rect of ['<rect width="200" height="60" fill="#F6F1E7"/>', '<rect x="0" y="0" width="100%" height="100%" fill="#f6f1e7"></rect>']) expect(withoutSheet(sheet(rect), '#F6F1E7')).toBe(good)
  })

  it('stays when it is part of the logo', () => {
    for (const rect of ['<rect width="60" height="60" fill="#F6F1E7"/>', '<rect width="200" height="60" fill="#9C3D1B"/>', '<rect x="20" width="200" height="60" fill="#F6F1E7"/>']) expect(withoutSheet(sheet(rect), '#F6F1E7')).toBe(sheet(rect))
    expect(withoutSheet(good, '#F6F1E7')).toBe(good)
  })
})

describe('the concepts', () => {
  const brief = (name: string, sign?: string) => ({ ...briefOf(fullBook('en', false)), name, sign })

  it.each(['Bike shop', 'Café Zoë & Co', 'A', 'Zeppelin <3'])('are drawn without a model and pass the checks for "%s"', (name) => {
    const concepts = scriptedConcepts(brief(name))
    expect(concepts.map(c => c.direction)).toEqual(['wordmark', 'monogram', 'symbol'])
    for (const c of concepts) expect(logoProblems(c.svg, PALETTE), c.direction).toEqual([])
  })

  it.each([
    ['wordmark', 'The name alone, set in the heading font, on every file; nothing of an earlier logo has to stay.'],
    ['wordmark', 'De naam alleen, in het lettertype van de koppen.'],
    ['monogram', 'Une lettre à côté du nom.'],
    ['monogram', 'Een letter naast de naam, zoals op de gevel.'],
    ['symbol', 'Een symbool naast de naam: de jaarringen van een boom.'],
    ['symbol', 'Un symbole à côté du nom.'],
    // Read by the model: these name two kinds, rule one out, or say nothing the program knows.
    [null, 'The name alone on the van, a symbol on the app.'],
    [null, 'No symbol: a letter beside the name.'],
    [null, 'Growth rings, left of the name.'],
    [null, undefined]
  ])('know %s in "%s"', (direction, sign) => expect(directionIn(sign)).toBe(direction))

  it.each(['wordmark', 'monogram', 'symbol'])('are three different ones of the kind the owner decided on: %s', async (direction) => {
    const sign = { wordmark: 'The name alone.', monogram: 'A letter beside the name.', symbol: 'A symbol beside the name.' }[direction]
    const { concepts } = await drawConcepts(brief('Bike shop', sign), null)
    expect(concepts.map(c => [c.id, c.direction])).toEqual([['1', direction], ['2', direction], ['3', direction]])
    expect(new Set(concepts.map(c => c.svg)).size).toBe(3)
    for (const c of concepts) expect(logoProblems(c.svg, PALETTE), c.id).toEqual([])
  })

  it('are asked for with the decision as a rule, and one per kind only without one', () => {
    const asked = logoPrompt(brief('Bike shop', 'A symbol beside the name: growth rings.'))
    expect(asked).toContain('"A symbol beside the name: growth rings."\nThis decision is binding.')
    expect(asked).toContain('All three have the direction "symbol"')
    expect(asked).not.toMatch(/monogram|one per direction/)
    expect(logoPrompt(brief('Bike shop', 'Growth rings, left of the name.'))).toContain('the one direction this decision asks for')
    expect(logoPrompt(brief('Bike shop'))).toContain('one per direction')
  })

  it('take the decision that settles the sign, else the first one about the logo', () => {
    const doc = fullBook('en', false)
    const logo = decisionsOf(doc).filter(d => d.section === 'Logo')
    expect(briefOf(doc).sign).toBe(logo[0]!.text)
    expect(briefOf(doc, [logo.at(-1)!.n]).sign).toBe(logo.at(-1)!.text)
  })

  it('are parsed from the blocks a model answers with', () => {
    const answer = `<logo direction="wordmark" idea="Repair first">\n${good}\n</logo>\nnoise\n<logo direction="symbol" idea="">\n</logo>`
    expect(parseConcepts(answer)).toEqual([{ id: '1', direction: 'wordmark', idea: 'Repair first', svg: good }, { id: '3', direction: 'symbol', idea: '', svg: '' }])
    expect(parseConcepts(`<logo id="2" direction="symbol" idea="Rings">${good}</logo>`)[0]).toMatchObject({ id: '2', direction: 'symbol' })
  })

  it('take one repair round for what fails, and keep what passes', async () => {
    const mono = good.replace('Bike shop</text>', 'BS</text>')
    const bad = good.replace('#1D1B16', '#FF0000')
    const block = (direction: string, svg: string) => `<logo direction="${direction}" idea="i">${svg}</logo>`
    const asked: string[] = []
    const answers = [[block('wordmark', good), block('monogram', bad), block('symbol', mono)].join('\n'), block('monogram', good)]
    const drawn = await drawConcepts(brief('Bike shop'), async (messages) => {
      asked.push(messages.at(-1)!.content)
      return answers[asked.length - 1]!
    })
    expect(asked).toHaveLength(2)
    expect(asked[1]).toContain('2, monogram: colour #FF0000 is not in the palette')
    expect(drawn.failed).toEqual([])
    expect(drawn.concepts.map(c => c.direction)).toEqual(['wordmark', 'monogram', 'symbol'])
    expect(drawn.concepts.every(c => c.svg.includes('xmlns='))).toBe(true)
  })

  it('name what still fails after the repair round, and ask no third time', async () => {
    let calls = 0
    const drawn = await drawConcepts(brief('Bike shop'), async () => {
      calls++
      return `<logo direction="wordmark" idea="i">${good}</logo>`
    })
    expect(calls).toBe(2)
    expect(drawn.concepts.map(c => c.direction)).toEqual(['wordmark'])
    expect(drawn.failed.map(f => f.direction)).toEqual(['monogram', 'symbol'])
  })
})

let store: ReturnType<typeof createStore>
let projectId: string
beforeEach(() => {
  const db = new DatabaseSync(':memory:')
  migrate(db)
  store = createStore(db)
  projectId = store.createProject(store.createUser({ email: 'o@example.org', name: 'o', role: 'owner' }).id, 'Bike shop').id
})

describe('the logo in the files Blazonry makes', () => {
  const put = (variant: string, origin: string, svg = cleanLogo(good)) => store.putFile(projectId, 'logo', variant, { name: `logo-${variant}.svg`, meta: { origin }, data: Buffer.from(svg) })

  it('is listed in the book: a drawn one is a concept, an uploaded one final, none leaves no list', () => {
    const doc = fullBook('en', true)
    put('primary', 'drawn')
    syncLogo(doc, logoFiles(store, projectId))
    expect(facts(doc).logo).toEqual([{ variant: 'primary', path: 'assets/logo-primary.svg' }])
    expect(facts(doc).logoStatus).toBe('concept')
    store.deleteFile(projectId, 'logo', 'primary')
    put('primary', 'uploaded')
    put('mono', 'uploaded')
    syncLogo(doc, logoFiles(store, projectId))
    expect(facts(doc).logo.map(l => l.variant)).toEqual(['primary', 'mono'])
    expect(facts(doc).logoStatus).toBe('final')
    for (const v of ['primary', 'mono']) store.deleteFile(projectId, 'logo', v)
    syncLogo(doc, logoFiles(store, projectId))
    expect(facts(doc).logo).toEqual([])
  })

  it('replaces the wordmark in the presentation and the guide, inline, with its status', () => {
    const doc = fullBook('en', true)
    put('primary', 'drawn')
    syncLogo(doc, logoFiles(store, projectId))
    for (const html of [renderPresentation(doc, undefined, { logo: logoFiles(store, projectId)[0]!.svg }), renderGuide(doc, undefined, { logo: logoFiles(store, projectId)[0]!.svg })]) {
      expect(html).toContain('<svg class="logo" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 60"')
      expect(html).toContain('data-logo-status="concept"')
      expect(html).not.toContain('<use href="#logo"')
    }
  })

  it.skipIf(!scripts)('travels in the folder, and the folder passes the plugin\'s checks', async () => {
    const { checkShowcase } = await loadPlugin(scripts!, 'check-showcase.mjs')
    const { checkLogo } = await loadPlugin(scripts!, 'check-logo.mjs')
    const doc = fullBook('en', true)
    put('primary', 'drawn')
    put('mono', 'uploaded')
    syncLogo(doc, logoFiles(store, projectId))
    const made = bundle(store, projectId, doc)
    const text = made.file.toString('latin1')
    expect(text).toContain('branding/assets/logo-primary.svg')
    expect(text).toContain('branding/assets/logo-mono.svg')
    expect(made.notes.join(' ')).toContain('concept drawn by a model')
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'logo-'))
    const brand = serializeDoc(doc)
    fs.writeFileSync(path.join(dir, 'brand.md'), brand)
    fs.writeFileSync(path.join(dir, 'logo.svg'), cleanLogo(good))
    expect(checkLogo(cleanLogo(good), brand)).toEqual([])
    expect(checkShowcase(renderPresentation(doc, undefined, { logo: logoFiles(store, projectId)[0]!.svg }), brand, { dir })).toEqual([])
    expect(checkShowcase(renderGuide(doc, undefined, { logo: logoFiles(store, projectId)[0]!.svg }), brand, { guide: true, dir })).toEqual([])
  })
})

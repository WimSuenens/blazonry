import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { DatabaseSync } from 'node:sqlite'
import { addDecision, facts, serializeDoc, setList } from '../../server/interview/brand'
import { checkSet, rulesFor } from '../../server/drawing/check-icons'
import { conceptName, conceptsOf, drawIcons, iconPrompt, parseIcons, scriptedIcons } from '../../server/drawing/icons'
import { briefOf } from '../../server/drawing/logo'
import { buildSheet, buildSprite } from '../../server/drawing/sprite'
import { bundle } from '../../server/presentation/bundle'
import { renderGuide } from '../../server/presentation/guide'
import { renderPresentation } from '../../server/presentation/render'
import { ownAssets, ownFiles, ownRules, syncOwn } from '../../server/presentation/project-own-icons'
import { migrate, createStore } from '../../server/utils/store'
import { fullBook } from './book-fixture'
import { loadPlugin, pluginScripts } from './plugin'

const scripts = pluginScripts(['sprite.mjs', 'check-showcase.mjs', 'check-icons.mjs', 'brand.mjs'])
const RULES = { stroke: 1.5, size: 24 }
const HEX = ['#F6F1E7', '#1D1B16', '#9C3D1B', '#E3B02D']
const CONCEPTS = ['repair', 'wheel', 'warranty', 'workshop']
const brief = () => briefOf(fullBook('en', false))

describe('concept names', () => {
  it.each([['Repair', 'repair'], ['  Café  Wheel! ', 'cafe-wheel'], ['a/b', 'a-b'], ['!!!', '']])('%s -> "%s"', (text, name) => expect(conceptName(text)).toBe(name))
  it('are unique and never empty', () => expect(conceptsOf(['Repair', 'repair', '', 'Wheel'])).toEqual(['repair', 'wheel']))
})

describe('the placeholder icons', () => {
  it('pass every check, in all three directions, for four and for eight concepts', async () => {
    for (const concepts of [CONCEPTS, [...CONCEPTS, 'a', 'b', 'c', 'd']]) {
      const drawn = await drawIcons(brief(), concepts, RULES, [], null)
      expect(drawn.placeholder).toBe(true)
      expect(drawn.icons).toHaveLength(concepts.length * 3)
      expect(drawn.icons.flatMap(i => i.problems)).toEqual([])
    }
  })
  it('make one set when merged across directions', () => {
    const { icons } = scriptedIcons(CONCEPTS, RULES)
    const merged = CONCEPTS.map((name, i) => ({ file: `${name}.svg`, text: icons.find(x => x.name === name && x.direction === 'ABC'[i % 3])!.svg }))
    expect(checkSet(merged, rulesFor(1.5, HEX))).toEqual([])
  })
})

describe('asking a model', () => {
  const block = (direction: string, name: string, svg: string) => `<icon direction="${direction}" name="${name}">\n${svg}\n</icon>`
  const placeholders = scriptedIcons(CONCEPTS, RULES)
  const all = placeholders.icons.map(i => block(i.direction, i.name, i.svg))

  it('puts the stroke, the concepts and the decisions into the prompt', () => {
    const prompt = iconPrompt(brief(), CONCEPTS, RULES, ['Outline icons, 1.5 px stroke.'])
    expect(prompt).toContain('stroke-width="1.5"')
    expect(prompt).toContain('repair, wheel, warranty, workshop')
    expect(prompt).toContain('Imagery: Outline icons, 1.5 px stroke.')
    expect(prompt).toContain('Core message: Repair first, then replace.')
  })

  it('reads blocks and the idea of each direction', () => {
    const text = `${all.slice(0, 2).join('\n')}\n<direction id="A" idea="Wheels"/>\n<direction id="Z" idea="no"/>`
    const parsed = parseIcons(text)
    expect(parsed.icons.map(i => `${i.direction}/${i.name}`)).toEqual(['A/repair', 'B/repair'])
    expect(parsed.ideas).toEqual({ A: 'Wheels' })
  })

  it('takes one repair round for what is missing or fails, and keeps what passes', async () => {
    const broken = block('B', 'wheel', placeholders.icons.find(i => i.direction === 'B' && i.name === 'wheel')!.svg.replace('fill="none"/>', 'fill="red"/>'))
    const first = [...all.filter(b => !b.includes('direction="C" name="repair"') && !b.includes('direction="B" name="wheel"')), broken].join('\n')
    const asked: string[] = []
    const drawn = await drawIcons(brief(), CONCEPTS, RULES, [], async (messages) => {
      asked.push(messages.at(-1)!.content)
      return asked.length === 1 ? first : [all.find(b => b.includes('direction="C" name="repair"'))!, all.find(b => b.includes('direction="B" name="wheel"'))!].join('\n')
    })
    expect(asked).toHaveLength(2)
    expect(asked[1]).toContain('C repair: the answer holds no icon')
    expect(asked[1]).toContain('B wheel:')
    expect(drawn.icons.flatMap(i => i.problems)).toEqual([])
  })

  it('names what still fails after the repair, and does not ask a third time', async () => {
    let calls = 0
    const drawn = await drawIcons(brief(), CONCEPTS, RULES, [], async () => {
      calls++
      return all.slice(0, 6).join('\n')
    })
    expect(calls).toBe(2)
    expect(drawn.icons.filter(i => i.problems.length)).toHaveLength(CONCEPTS.length * 3 - 6)
  })
})

describe('the grid and the stroke', () => {
  it('come from a measured library set first, then an own set, then the Imagery decision', () => {
    const doc = fullBook('en', false)
    expect(ownRules(doc)).toBeNull()
    addDecision(doc, 'Imagery', 'Outline icons with a 2 px stroke.', 40)
    expect(ownRules(doc)).toEqual({ rules: { stroke: 2, size: 24 }, from: 'decision' })
    setList(doc, 'icons', [{ set: 'Bike icons', source: 'custom', path: 'assets/icons', size: '24', stroke: '1.75' }])
    expect(ownRules(doc)).toMatchObject({ rules: { stroke: 1.75 }, from: 'own' })
    setList(doc, 'icons', [{ set: 'Heroicons', source: 'https://github.com/tailwindlabs/heroicons', licence: 'open', size: '24', stroke: '1.5' }])
    expect(ownRules(doc)).toMatchObject({ rules: { stroke: 1.5 }, from: 'library' })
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

const kept = async () => {
  const doc = fullBook('en', true)
  setList(doc, 'icons', [{ set: 'Heroicons', source: 'https://github.com/tailwindlabs/heroicons', licence: 'open', size: '24', stroke: '1.5' }])
  const drawn = await drawIcons(brief(), CONCEPTS, RULES, [], null)
  for (const i of drawn.icons.filter(x => x.direction === 'A')) store.putFile(projectId, 'icon', i.name, { name: `${i.name}.svg`, meta: { direction: 'A' }, data: Buffer.from(i.svg) })
  syncOwn(doc, ownFiles(store, projectId), RULES)
  return doc
}

describe('the own set in the book and the files', () => {
  it('is an `icons` item next to the library set, and goes away again', async () => {
    const doc = await kept()
    expect(facts(doc).icons.map(i => [i.set, i.source])).toEqual([['Heroicons', 'https://github.com/tailwindlabs/heroicons'], ['Bike shop icons', 'custom']])
    expect(facts(doc).icons[1]).toMatchObject({ path: 'assets/icons', size: '24', stroke: '1.5' })
    syncOwn(doc, [], RULES)
    expect(facts(doc).icons.map(i => i.set)).toEqual(['Heroicons'])
  })

  it('shows in the pages as inline icons that name their set, and travels in the folder with a sprite and a proof sheet', async () => {
    const doc = await kept()
    const assets = { own: ownAssets(store, projectId, doc)! }
    for (const html of [renderPresentation(doc, undefined, assets), renderGuide(doc, undefined, assets)]) {
      expect(html.match(/data-icon-set="Bike shop icons"/g)).toHaveLength(4)
      expect(html).toContain('Bike shop icons. Own icons: a concept drawn from the brand book')
    }
    const made = bundle(store, projectId, doc)
    const text = made.file.toString('latin1')
    for (const wanted of ['repair.svg', 'workshop.svg', 'icons.svg', 'sheet.html']) expect(text).toContain(`branding/assets/icons/${wanted}`)
    expect(made.notes.join(' ')).toContain('own icons are a concept')
  })

  it.skipIf(!scripts)('are accepted by the plugin: its icon checker, its sprite and sheet, and its showcase check', async () => {
    const doc = await kept()
    const plugin = await loadPlugin(scripts!, 'sprite.mjs')
    const { parseBrand } = await loadPlugin(scripts!, 'brand.mjs')
    const { checkSet: pluginCheckSet, rulesOf } = await loadPlugin(scripts!, 'check-icons.mjs')
    const { checkShowcase } = await loadPlugin(scripts!, 'check-showcase.mjs')
    const files = ownFiles(store, projectId).map(f => ({ name: `${f.name}.svg`, text: f.svg }))
    expect(buildSprite(files)).toBe(plugin.buildSprite(files))
    const brandText = serializeDoc(doc)
    const { brand } = parseBrand(brandText)
    const f = facts(doc)
    expect(buildSheet({ brand: { name: f.name, language: f.language, colours: f.colours }, files })).toBe(plugin.buildSheet({ brand, files }))
    expect(pluginCheckSet(files.map(x => ({ file: x.name, text: x.text })), rulesOf(brandText))).toEqual([])
    const assets = { own: ownAssets(store, projectId, doc)! }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'own-icons-'))
    expect(checkShowcase(renderPresentation(doc, undefined, assets), brandText, { dir })).toEqual([])
    expect(checkShowcase(renderGuide(doc, undefined, assets), brandText, { guide: true, dir })).toEqual([])
  })
})

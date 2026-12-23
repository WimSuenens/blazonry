import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { DatabaseSync } from 'node:sqlite'
import { addDecision, facts, serializeDoc, setList } from '../../server/interview/brand'
import { assess } from '../../server/icons/assess'
import { licenceText, loadSet, measure, specimensOf } from '../../server/icons/library'
import { bundle } from '../../server/presentation/bundle'
import { iconAssets, setLibraryItem, storedSet } from '../../server/presentation/project-icons'
import { renderGuide } from '../../server/presentation/guide'
import { renderPresentation } from '../../server/presentation/render'
import { migrate, createStore } from '../../server/utils/store'
import { fullBook } from './book-fixture'
import { loadPlugin, pluginScripts } from './plugin'

const scripts = pluginScripts(['check-showcase.mjs', 'brand.mjs'])
const SOURCE = 'https://github.com/tailwindlabs/heroicons'
const LICENCE = 'HeroIcons icons, licence MIT. Copied from https://github.com/tailwindlabs/heroicons/blob/master/LICENSE\n\nMIT License\n'

let store: ReturnType<typeof createStore>
let projectId: string
beforeEach(() => {
  const db = new DatabaseSync(':memory:')
  migrate(db)
  store = createStore(db)
  projectId = store.createProject(store.createUser({ email: 'o@example.org', name: 'o', role: 'owner' }).id, 'Bike shop').id
})

const chosen = async (licence: string | null = LICENCE) => {
  const { set, from } = await loadSet('heroicons')
  const measured = measure(set)
  store.putFile(projectId, 'icon-set', 'heroicons', { name: 'LICENSE-heroicons.txt', meta: { set: 'Heroicons', spdx: 'MIT', specimens: specimensOf(set), measured, from }, data: Buffer.from(licence ?? '') })
  const doc = fullBook('en', true)
  setLibraryItem(doc, { set: 'Heroicons', source: SOURCE, size: '24', stroke: '1.5' })
  return doc
}

describe('assessing a set against the decisions', () => {
  it('fits when the Imagery decisions name the stroke it draws, or none', async () => {
    const doc = fullBook('en', false)
    expect((await assess('heroicons', doc)).verdict).toBe('ok')
    addDecision(doc, 'Imagery', 'Outline icons on a 24 px grid with a 1.5 px stroke.', 40)
    const result = await assess('heroicons', doc)
    expect(result).toMatchObject({ verdict: 'ok', decided: 1.5, stroke: 1.5 })
  })
  it('does not fit when the decision names another stroke, and says both', async () => {
    const doc = fullBook('en', false)
    addDecision(doc, 'Imagery', 'Icons with a 2 px stroke.', 40)
    expect(await assess('heroicons', doc)).toMatchObject({ verdict: 'mismatch', decided: 2, stroke: 1.5 })
  })
})

describe('the icon set in the book', () => {
  it('replaces the library item and keeps an own set', () => {
    const doc = fullBook('en', false)
    setList(doc, 'icons', [{ set: 'Lucide', source: 'https://github.com/lucide-icons/lucide', licence: 'open', size: '24', stroke: '2' }, { set: 'Bike icons', source: 'custom', path: 'assets/icons', size: '24', stroke: '2' }])
    setLibraryItem(doc, { set: 'Heroicons', source: SOURCE, size: '24', stroke: '1.5' })
    expect(facts(doc).icons.map(i => i.set)).toEqual(['Heroicons', 'Bike icons'])
    setLibraryItem(doc, null)
    expect(facts(doc).icons.map(i => i.set)).toEqual(['Bike icons'])
  })
})

describe('the icons in the files Blazonry makes', () => {
  it('are specimens with their credit line, and the licence text travels in the folder', async () => {
    const doc = await chosen()
    const assets = iconAssets(store, projectId, doc)!
    expect(assets.specimens).toHaveLength(8)
    for (const html of [renderPresentation(doc, undefined, { icons: assets }), renderGuide(doc, undefined, { icons: assets })]) {
      expect(html.match(/data-icon-set="Heroicons"/g)).toHaveLength(8)
      expect(html).toContain(`Icons: Heroicons, MIT, ${SOURCE}`)
    }
    expect(renderGuide(doc, undefined, { icons: assets })).toContain('1.5 px')
    expect(bundle(store, projectId, doc).file.toString('latin1')).toContain('branding/assets/icons/LICENSE-heroicons.txt')
  })

  it('are only named when the licence text is missing, and the folder says so', async () => {
    const doc = await chosen(null)
    expect(iconAssets(store, projectId, doc)).toBeUndefined()
    expect(renderGuide(doc)).not.toContain('data-icon-set')
    expect(bundle(store, projectId, doc).notes.join(' ')).toContain('not copied')
  })

  it('are never copied for a licensed set', async () => {
    const doc = await chosen()
    setList(doc, 'icons', [{ set: 'Heroicons', source: SOURCE, licence: 'licensed', size: '24', stroke: '1.5' }])
    expect(iconAssets(store, projectId, doc)).toBeUndefined()
  })

  it('come back from the store as they went in', async () => {
    await chosen()
    expect(storedSet(store, projectId, 'heroicons')).toMatchObject({ set: 'Heroicons', spdx: 'MIT', licenceText: LICENCE, from: 'local package' })
  })

  it.skipIf(!scripts)('pass the plugin\'s checks, with the licence file beside them', async () => {
    const { checkShowcase } = await loadPlugin(scripts!, 'check-showcase.mjs')
    const doc = await chosen()
    const assets = { icons: iconAssets(store, projectId, doc)! }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'icons-'))
    fs.mkdirSync(path.join(dir, 'assets', 'icons'), { recursive: true })
    fs.writeFileSync(path.join(dir, 'assets', 'icons', assets.icons.licenceName), assets.icons.licenceText)
    const brand = serializeDoc(doc)
    expect(checkShowcase(renderPresentation(doc, undefined, assets), brand, { dir })).toEqual([])
    expect(checkShowcase(renderGuide(doc, undefined, assets), brand, { guide: true, dir })).toEqual([])
    // Without the licence file the plugin refuses, which is what the folder's file is for.
    expect(checkShowcase(renderPresentation(doc, undefined, assets), brand, { dir: fs.mkdtempSync(path.join(os.tmpdir(), 'icons-')) }).join(' ')).toContain('LICENSE-heroicons.txt')
  })
})

describe('the licence text', () => {
  it('is refused without a licence file address on GitHub, and says where to copy it from', async () => {
    await expect(licenceText({ license: { url: 'https://example.org/licence' } })).rejects.toThrow('copy it from https://example.org/licence')
  })
})

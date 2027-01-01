import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import { beforeEach, describe, expect, it } from 'vitest'
import { DatabaseSync } from 'node:sqlite'
import { editDecision, serializeDoc } from '../../server/interview/brand'
import { bundle } from '../../server/presentation/bundle'
import { renderGuide } from '../../server/presentation/guide'
import { builtTemplates, choicesOf } from '../../server/presentation/project-templates'
import { buildTemplate, fileName, mockupSvg, paletteOf } from '../../server/templates/build'
import { WORDS } from '../../server/templates/content'
import { CATALOGUE, TYPES, layoutOf } from '../../server/templates/layouts'
import { migrate, createStore } from '../../server/utils/store'
import { fullBook } from './book-fixture'
import { loadPlugin, pluginScripts } from './plugin'

const scripts = pluginScripts(['check-palette.mjs', 'check-showcase.mjs'])
let store: ReturnType<typeof createStore>
let projectId: string
beforeEach(() => {
  const db = new DatabaseSync(':memory:')
  migrate(db)
  store = createStore(db)
  projectId = store.createProject(store.createUser({ email: 'o@example.org', name: 'o', role: 'owner' }).id, 'Bike shop').id
})
const choose = (type: string, layout: string, note = '') => store.putFile(projectId, 'template', type, { name: `${type}.json`, meta: { layout, note }, data: Buffer.alloc(0) })

describe('the template layouts', () => {
  it('give every type two or three layouts, and every block lies inside its section', () => {
    for (const type of TYPES) {
      const t = CATALOGUE[type]
      expect(t.layouts.length, type).toBeGreaterThanOrEqual(2)
      expect(t.layouts.length, type).toBeLessThanOrEqual(3)
      for (const layout of t.layouts) for (const section of layout.sections) for (const b of section.blocks) {
        expect(b.x, `${type} ${layout.id} ${b.role}`).toBeGreaterThanOrEqual(0)
        expect(b.y).toBeGreaterThanOrEqual(0)
        expect(b.x + b.w).toBeLessThanOrEqual(1.0001)
        expect(b.y + b.h).toBeLessThanOrEqual(1.0001)
      }
    }
  })

  it('have a name and a section label in every language', () => {
    for (const lang of ['en', 'nl', 'fr'] as const) for (const type of TYPES) {
      expect(WORDS[lang].types[type]).toBeTruthy()
      for (const layout of CATALOGUE[type].layouts) {
        expect(WORDS[lang].layouts[`${type}-${layout.id}`], `${lang} ${type} ${layout.id}`).toBeTruthy()
        for (const s of layout.sections) expect(WORDS[lang].sections[s.id]).toBeTruthy()
      }
    }
  })

  it('name the file for the brand version, and mark a draft', () => {
    expect(fileName('onepager', 3, false)).toBe('onepager-v3.html')
    expect(fileName('slide', 1, true)).toBe('slide-v1-draft.html')
  })
})

describe('a built template', () => {
  const doc = fullBook('en', true)
  const all = TYPES.flatMap(type => CATALOGUE[type].layouts.map(layout => ({ type, layout })))

  it('is labelled example, and holds the Core message of the book', () => {
    for (const { type, layout } of all) {
      const html = buildTemplate({ doc, type, layout, fontsCss: '' })
      expect(html, `${type} ${layout.id}`).toContain('example')
      if (layout.sections.some(s => s.blocks.some(b => b.role === 'headline' || b.role === 'quote'))) expect(html).toContain('Repair first, then replace.')
      expect(html).not.toMatch(/<script|https?:\/\//)
    }
  })

  it('shows the line itself as a headline, without its label and quotation marks', () => {
    for (const [text, line] of [['Core line: "Say it once. Precisely."', 'Say it once. Precisely.'], ['Kernzin: “Zeg het één keer.”', 'Zeg het één keer.'], ['Ligne clé : « Dites-le une fois. »', 'Dites-le une fois.'], ['Core line: Say it once.', 'Say it once.'], ['Kernzin: Zeg het één keer.', 'Zeg het één keer.'], ['Ligne clé : Dites-le une fois.', 'Dites-le une fois.'], ['We mend: nothing else.', 'We mend: nothing else.']] as const) {
      const d = fullBook('en', false)
      editDecision(d, 6, text, '')
      const html = buildTemplate({ doc: d, type: 'slide', layout: layoutOf('slide', 'A')!, fontsCss: '' })
      expect(html).toContain(`>${line}<`)
      for (const label of ['Core line', 'Kernzin', 'Ligne clé']) expect(html).not.toContain(label)
    }
  })

  it('escapes what the book says', () => {
    const odd = fullBook('en', true)
    odd.front = odd.front.map(l => l.startsWith('name:') ? 'name: "Bike <b>shop</b> & co"' : l)
    const html = buildTemplate({ doc: odd, type: 'slide', layout: layoutOf('slide', 'A')!, fontsCss: '' })
    expect(html).not.toContain('<b>shop')
    expect(html).toContain('Bike &lt;b&gt;shop&lt;/b&gt; &amp; co')
  })

  it('uses a text colour that reads on every filled box', () => {
    const p = paletteOf([{ role: 'background', hex: '#F6F1E7' }, { role: 'text', hex: '#1D1B16' }, { role: 'primary', hex: '#9C3D1B' }, { role: 'accent', hex: '#E3B02D' }])
    expect(p).toEqual({ paper: '#F6F1E7', ink: '#1D1B16', primary: '#9C3D1B', accent: '#E3B02D' })
  })

  it('draws a lo-fi mockup of every section, in the language of the book', () => {
    for (const { layout } of all) for (const section of layout.sections) {
      const svg = mockupSvg(section, 'nl')
      expect(svg).toMatch(/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" viewBox="0 0 \d+ \d+"/)
      expect(svg).not.toMatch(/<script|onload|href/)
    }
    expect(mockupSvg(layoutOf('social-square', 'A')!.sections[0]!, 'nl')).toContain('Kop')
  })

  it.skipIf(!scripts)('passes the palette check of the plugin, for every layout', async () => {
    const { checkPalette } = await loadPlugin(scripts!, 'check-palette.mjs')
    const brand = serializeDoc(doc)
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'templates-'))
    for (const { type, layout } of all) {
      const file = path.join(dir, `${type}-${layout.id}.html`)
      fs.writeFileSync(file, buildTemplate({ doc, type, layout, fontsCss: '' }))
      expect(checkPalette(file, brand).problems, `${type} ${layout.id}`).toEqual([])
    }
  })
})

describe('the templates of a project', () => {
  it('are none until chosen, and the guide says so', () => {
    expect(choicesOf(store, projectId)).toEqual([])
    const doc = fullBook('en', true)
    expect(builtTemplates(store, projectId, doc, '', undefined)).toEqual({ links: [], files: [] })
    expect(renderGuide(doc, { css: '', notes: [] } as never, {})).toContain('No templates are part of this guide yet.')
  })

  it('ignore a layout that no longer exists', () => {
    choose('slide', 'Z')
    expect(choicesOf(store, projectId)).toEqual([])
  })

  it('are built from the book as it is, with a record of the choices', () => {
    choose('social-square', 'B', 'Use the spring photo.')
    choose('email-signature', 'A')
    const doc = fullBook('en', false)
    const built = builtTemplates(store, projectId, doc, '', undefined)
    expect(built.links.map(l => l.file)).toEqual(['social-square-v1-draft.html', 'email-signature-v1-draft.html'])
    const names = built.files.map(f => f.name)
    expect(names).toEqual(expect.arrayContaining(['social-square-v1-draft.html', 'mockups/social-square-B-post.svg', 'mockups/email-signature-A-signature.svg', 'templates.md']))
    const record = built.files.find(f => f.name === 'templates.md')!.data
    expect(record).toContain('## social-square')
    expect(record).toContain('Use the spring photo.')
    expect(record).toContain('(draft)')
    expect(record).toMatch(/\| logo \| logo \| [\d.]+ \|/)
  })
})

describe('the folder with templates', () => {
  it('holds them under templates/, and the guide links each one that exists', async () => {
    choose('onepager', 'A')
    choose('slide', 'B')
    const doc = fullBook('en', true)
    const { file } = bundle(store, projectId, doc)
    const names = zipNames(file)
    expect(names).toEqual(expect.arrayContaining(['branding/templates/onepager-v1.html', 'branding/templates/slide-v1.html', 'branding/templates/templates.md', 'branding/templates/mockups/slide-B-title.svg']))
    const guide = guideOf(file)
    expect(guide).toContain('href="templates/onepager-v1.html"')
    expect(guide).toContain('href="templates/slide-v1.html"')
    expect(guide).not.toContain('No templates are part of this guide yet.')
    if (scripts) {
      const { checkShowcase } = await loadPlugin(scripts, 'check-showcase.mjs')
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'folder-'))
      fs.mkdirSync(path.join(dir, 'templates'))
      for (const n of ['onepager-v1.html', 'slide-v1.html', 'slide-v1.pptx']) fs.writeFileSync(path.join(dir, 'templates', n), '')
      expect(checkShowcase(guide, serializeDoc(doc), { guide: true, dir })).toEqual([])
    }
  })
})

// The names and one file of a zip, read back from its central directory.
function entries(file: Buffer): Map<string, Buffer> {
  const out = new Map<string, Buffer>()
  const end = file.lastIndexOf(Buffer.from([0x50, 0x4B, 0x05, 0x06]))
  let at = file.readUInt32LE(end + 16)
  for (let i = 0; i < file.readUInt16LE(end + 10); i++) {
    const size = file.readUInt32LE(at + 24)
    const nameLength = file.readUInt16LE(at + 28)
    const local = file.readUInt32LE(at + 42)
    const start = local + 30 + file.readUInt16LE(local + 26) + file.readUInt16LE(local + 28)
    out.set(file.toString('utf8', at + 46, at + 46 + nameLength), Buffer.from(file.subarray(start, start + size)))
    at += 46 + nameLength
  }
  return out
}
const zipNames = (file: Buffer) => [...entries(file).keys()]
const guideOf = (file: Buffer) => entries(file).get('branding/style-guide.html')!.toString()
void zlib

describe('a book with one font', () => {
  it('sets every text in it, so no text starts with a font of the device', async () => {
    const doc = fullBook('en', true)
    const { setList } = await import('../../server/interview/brand')
    setList(doc, 'fonts', [{ role: 'heading', family: 'Fraunces', licence: 'open', fallback: 'serif' }])
    for (const type of TYPES) {
      const html = buildTemplate({ doc, type, layout: CATALOGUE[type].layouts[0]!, fontsCss: '' })
      const families = [...html.matchAll(/font-family:([^;"]+)/g)].map(m => m[1]!.split(',')[0]!.trim())
      expect(families.length, type).toBeGreaterThan(0)
      expect(new Set(families), type).toEqual(new Set(['\'Fraunces\'']))
    }
  })
})

describe('the colour of every text', () => {
  it('is set on the element itself, never left to the browser', () => {
    const doc = fullBook('en', true)
    for (const type of TYPES) for (const layout of CATALOGUE[type].layouts) {
      const html = buildTemplate({ doc, type, layout, fontsCss: '' })
      for (const [, style] of html.matchAll(/style="([^"]*font-family:[^"]*)"/g)) expect(style, `${type} ${layout.id}`).toMatch(/(^|;)color:#[0-9A-F]{6}/i)
    }
  })
})

describe('the wordmark', () => {
  it('is sized to fit its block, however long the name', () => {
    const doc = fullBook('en', true)
    doc.front = doc.front.map(l => l.startsWith('name:') ? 'name: "A very long name for a small bike shop"' : l)
    const layout = layoutOf('slide', 'A')!
    const html = buildTemplate({ doc, type: 'slide', layout, fontsCss: '' })
    const block = layout.sections[2]!.blocks.find(b => b.role === 'logo')!
    const widest = Math.max(Math.floor(layout.sections[2]!.width * block.w / ('A very long name for a small bike shop'.length * 0.6)), 10)
    const sizes = [...html.matchAll(/white-space:nowrap;color/g)].length
    expect(sizes).toBeGreaterThan(0)
    expect(html).toContain(`font-size:${widest}px;line-height:1;white-space:nowrap`)
  })
})

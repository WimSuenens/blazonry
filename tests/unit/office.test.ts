import zlib from 'node:zlib'
import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it } from 'vitest'
import { facts } from '../../server/interview/brand'
import { bundle } from '../../server/presentation/bundle'
import { readTables } from '../../server/presentation/fonts'
import { forgetInstallFonts, fontsZip, installableFonts, namedBold } from '../../server/presentation/install-fonts'
import { markKey, markOf, markSize, pngSize } from '../../server/presentation/project-mark'
import { builtTemplates } from '../../server/presentation/project-templates'
import { buildTemplate } from '../../server/templates/build'
import { buildDocx } from '../../server/templates/docx'
import { CATALOGUE, layoutOf } from '../../server/templates/layouts'
import { buildPptx } from '../../server/templates/pptx'
import { createStore, migrate } from '../../server/utils/store'
import { fullBook } from './book-fixture'

function unzip(file: Buffer): Map<string, Buffer> {
  const out = new Map<string, Buffer>()
  const end = file.lastIndexOf(Buffer.from([0x50, 0x4B, 0x05, 0x06]))
  let at = file.readUInt32LE(end + 16)
  for (let i = 0; i < file.readUInt16LE(end + 10); i++) {
    const nameLength = file.readUInt16LE(at + 28)
    const local = file.readUInt32LE(at + 42)
    const start = local + 30 + file.readUInt16LE(local + 26) + file.readUInt16LE(local + 28)
    out.set(file.toString('utf8', at + 46, at + 46 + nameLength), Buffer.from(file.subarray(start, start + file.readUInt32LE(at + 24))))
    at += 46 + nameLength
  }
  return out
}
// An image of the right size is all the builders look at.
function png(width: number, height: number): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data])
    const size = Buffer.alloc(4)
    size.writeUInt32BE(data.length)
    const crc = Buffer.alloc(4)
    crc.writeUInt32BE(zlib.crc32(body))
    return Buffer.concat([size, body, crc])
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(width, 0)
  head.writeUInt32BE(height, 4)
  head.set([8, 6, 0, 0, 0], 8)
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(Buffer.alloc((width * 4 + 1) * height))), chunk('IEND', Buffer.alloc(0))])
}
// Every opened element is closed in order: enough to catch a slip in XML that is written by hand.
function wellFormed(text: string): boolean {
  const open: string[] = []
  for (const [, close, name, self] of text.replace(/<\?xml[^>]*\?>/, '').matchAll(/<(\/?)([\w:]+)(?:\s+[\w:]+="[^"<]*")*\s*(\/?)>/g)) {
    if (close) {
      if (open.pop() !== name) return false
    } else if (!self) open.push(name!)
  }
  return !open.length && !/<(?![/\w?])|&(?!amp;|lt;|gt;|quot;)/.test(text)
}

const mark = { png: png(300, 100), width: 300, height: 100 }
const doc = fullBook('en', true)
const all = (['slide', 'letter', 'quote', 'report'] as const).flatMap(type => CATALOGUE[type].layouts.flatMap(layout => [false, true].flatMap(template => [mark, undefined].map(m => ({ type, layout, template, mark: m })))))
const build = (x: typeof all[number], book = doc) => unzip((x.type === 'slide' ? buildPptx : buildDocx)({ type: x.type, doc: book, layout: x.layout, mark: x.mark, template: x.template }))

describe('an Office file', () => {
  it('is well-formed, and every part that is named exists', () => {
    for (const x of all) {
      const files = build(x)
      const label = `${x.type} ${x.layout.id} ${x.template} ${Boolean(x.mark)}`
      const types = files.get('[Content_Types].xml')!.toString()
      for (const [, name] of types.matchAll(/PartName="\/([^"]+)"/g)) expect(files.has(name!), `${label}: ${name}`).toBe(true)
      for (const [name, data] of files) {
        if (name.endsWith('.png')) continue
        expect(wellFormed(data.toString()), `${label}: ${name}`).toBe(true)
        if (!name.endsWith('.rels')) {
          const rels = files.get(name.replace(/([^/]+)$/, '_rels/$1.rels'))?.toString() ?? ''
          for (const [, id] of data.toString().matchAll(/r:(?:id|embed)="([^"]+)"/g)) expect(rels, `${label}: ${name} ${id}`).toContain(`Id="${id}"`)
          const ids = [...data.toString().matchAll(/<p:cNvPr id="(\d+)"/g)].map(m => m[1])
          expect(new Set(ids).size, `${label}: ${name}`).toBe(ids.length)
          continue
        }
        const folder = name.replace(/_rels\/[^/]+$/, '')
        for (const [, target] of data.toString().matchAll(/Target="([^"]+)"/g)) expect(files.has(new URL(target!, `file:///${folder}`).pathname.slice(1)), `${label}: ${name} ${target}`).toBe(true)
      }
      expect(types.includes('template.main+xml'), label).toBe(x.template)
      expect([...files.keys()].some(n => n.endsWith('logo.png')), label).toBe(Boolean(x.mark))
    }
  })

  it('has the colours and fonts of the brand in its theme, and no other colour', () => {
    const palette = facts(doc).colours.map(c => c.hex.replace('#', '').toUpperCase())
    for (const x of all) for (const [name, data] of build(x)) {
      if (name.endsWith('.png')) continue
      const text = data.toString()
      if (/theme1\.xml$/.test(name)) for (const font of facts(doc).fonts) expect(text).toContain(`typeface="${font.family}"`)
      const used = [...text.matchAll(/(?:srgbClr val|w:color w:val|w:color)="([0-9A-F]{6})"/g)].map(m => m[1]!)
      // A letter is printed on white.
      for (const hex of used) expect(x.type !== 'slide' ? [...palette, 'FFFFFF'] : palette, `${x.type} ${name}`).toContain(hex)
    }
  })

  it('escapes what the book says', () => {
    const odd = fullBook('en', true)
    odd.front = odd.front.map(l => l.startsWith('name:') ? 'name: "Bike <b>shop</b> & co"' : l)
    for (const x of all) for (const [name, data] of build(x, odd)) if (!name.endsWith('.png')) expect(wellFormed(data.toString()), name).toBe(true)
  })

  it('has real slide layouts with placeholders, and slides that use them', () => {
    const files = build(all[0]!)
    for (const n of [1, 2, 3]) {
      expect(files.get(`ppt/slideLayouts/slideLayout${n}.xml`)!.toString()).toMatch(/<p:ph type="(ctrTitle|title)"/)
      expect(files.get(`ppt/slides/slide${n}.xml`)!.toString()).not.toMatch(/<a:xfrm><a:off x="[1-9]/)
    }
    expect(files.get('ppt/slides/slide1.xml')!.toString()).toContain('Repair first, then replace.')
  })

  it('puts the name in letters where the logo would stand on a colour field', () => {
    const files = build({ type: 'slide', layout: layoutOf('slide', 'B')!, template: false, mark })
    expect(files.get('ppt/slideLayouts/slideLayout1.xml')!.toString()).not.toContain('<p:pic>')
    expect(files.get('ppt/slideLayouts/slideLayout3.xml')!.toString()).toContain('<p:pic>')
  })

  it('has no table in the header of a letter: Pages takes it apart and moves the logo', () => {
    for (const layout of CATALOGUE.letter.layouts) {
      const header = build({ type: 'letter', layout, template: false, mark }).get('word/header2.xml')!.toString()
      expect(header).not.toContain('<w:tbl>')
      expect(header).toContain('<w:drawing>')
      if (layout.id === 'A') expect(header).toMatch(/<w:tab w:val="right" w:pos="\d+"\/>.*<w:drawing>.*<w:tab\/><w:t>name@example\.org/)
    }
  })

  it('has a price table in a quote, and headings, a list and a table in a report', () => {
    for (const layout of CATALOGUE.quote.layouts) {
      const text = build({ type: 'quote', layout, template: false, mark }).get('word/document.xml')!.toString()
      expect(text).toContain('Name of the recipient')
      expect(text).toContain('<w:tblHeader/>')
      expect(text).toContain('Subtotal')
    }
    for (const layout of CATALOGUE.report.layouts) {
      const files = build({ type: 'report', layout, template: false, mark })
      const text = files.get('word/document.xml')!.toString()
      for (const style of ['Title', 'Heading1', 'Heading2', 'ListBullet', 'Quote', 'BrandTable', 'Caption']) {
        expect(text, style).toContain(`w:val="${style}"`)
        expect(files.get('word/styles.xml')!.toString(), style).toContain(`w:styleId="${style}"`)
      }
      expect(text).toContain('<w:pageBreakBefore/>')
    }
  })

  it('speaks the language of the book', () => {
    const files = unzip(buildDocx({ type: 'letter', doc: fullBook('nl', true), layout: layoutOf('letter', 'A')!, template: false }))
    expect(files.get('word/document.xml')!.toString()).toContain('Geachte heer of mevrouw,')
    expect(files.get('word/styles.xml')!.toString()).toContain('w:lang w:val="nl-BE"')
  })
})

let store: ReturnType<typeof createStore>
let projectId: string
beforeEach(() => {
  const db = new DatabaseSync(':memory:')
  migrate(db)
  store = createStore(db)
  projectId = store.createProject(store.createUser({ email: 'o@example.org', name: 'o', role: 'owner' }).id, 'Bike shop').id
  forgetInstallFonts()
})
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100"><rect width="300" height="100" fill="#1D1B16"/></svg>'
const choose = (type: string, layout: string) => store.putFile(projectId, 'template', type, { name: `${type}.json`, meta: { layout, note: '' }, data: Buffer.alloc(0) })

describe('the email signature', () => {
  it('carries the logo as a PNG with the name as its text, and the name in letters without one', () => {
    for (const layout of CATALOGUE['email-signature'].layouts) {
      const html = buildTemplate({ doc, type: 'email-signature', layout, fontsCss: '', mark })
      expect(html).toMatch(/<img src="data:image\/png;base64,[^"]+" width="144" height="48" alt="[^"]+"/)
      expect(html).not.toMatch(/<svg|<script|https?:/)
      expect(buildTemplate({ doc, type: 'email-signature', layout, fontsCss: '' })).not.toContain('<img')
    }
  })
})

describe('the image of the logo', () => {
  it('has a size from the drawing, and is read from a PNG only', () => {
    expect(markSize(SVG)).toEqual({ width: 1600, height: 533 })
    expect(markSize('<svg></svg>')).toBeNull()
    expect(pngSize(mark.png)).toEqual({ width: 300, height: 100 })
    expect(pngSize(Buffer.from('<svg>'.repeat(20)))).toBeNull()
  })

  it('counts only for the logo it was made from', () => {
    store.putFile(projectId, 'logo', 'primary', { name: 'logo-primary.svg', meta: {}, data: Buffer.from(SVG) })
    store.putFile(projectId, 'logo-png', 'primary', { name: 'logo-primary.png', meta: { key: markKey(store, projectId, doc) }, data: mark.png })
    expect(markOf(store, projectId, doc)).toMatchObject({ width: 300, height: 100 })
    store.putFile(projectId, 'logo', 'primary', { name: 'logo-primary.svg', meta: {}, data: Buffer.from(SVG.replace('#1D1B16', '#9C3D1B')) })
    expect(markOf(store, projectId, doc)).toBeUndefined()
  })
})

// A font with the tables that are changed.
function font(): Buffer {
  const text = Buffer.from('Regular', 'utf16le').swap16()
  const name = Buffer.alloc(18 + text.length)
  ;[0, 1, 18, 3, 1, 0x409, 2, text.length, 0].forEach((n, i) => name.writeUInt16BE(n, i * 2))
  text.copy(name, 18)
  const os2 = Buffer.alloc(96)
  os2.writeUInt16BE(0x40, 62)
  const tables: [string, Buffer][] = [['OS/2', os2], ['head', Buffer.alloc(54)], ['name', name]]
  const head = Buffer.alloc(12 + 48)
  head.writeUInt32BE(0x10000, 0)
  head.writeUInt16BE(3, 4)
  let at = head.length
  tables.forEach(([tag, data], i) => {
    head.write(tag, 12 + i * 16, 'latin1')
    head.writeUInt32BE(at, 20 + i * 16)
    head.writeUInt32BE(data.length, 24 + i * 16)
    at += data.length
  })
  return Buffer.concat([head, ...tables.map(t => t[1])])
}

describe('the fonts to install', () => {
  const OFL = 'Copyright 2020 The Makers\n\nThis Font Software is licensed under the SIL Open Font License, with Reserved Font Name explained below'
  const from = (licence: string | null) => async (url: string) => {
    const body = url.endsWith('LICENSE') ? licence && Buffer.from(licence) : font()
    return { ok: Boolean(body), arrayBuffer: async () => new Uint8Array(body || Buffer.alloc(0)).buffer as ArrayBuffer }
  }

  it('give the bold its own name and marks', () => {
    const tables = new Map(readTables(namedBold(font(), 'Fraunces')).tables.map(t => [t.tag, t.data]))
    expect(Buffer.from(tables.get('name')!).subarray(6 + 5 * 12).swap16().toString('utf16le')).toBe('FrauncesBoldFraunces BoldFraunces BoldFraunces-Bold')
    expect(tables.get('OS/2')!.readUInt16BE(62)).toBe(0x20)
    expect(tables.get('head')!.readUInt16BE(44)).toBe(1)
  })

  it('travel with their licence, and leave a changed file out when the name is reserved', async () => {
    const names = async (licence: string | null) => {
      forgetInstallFonts()
      return installableFonts(store, projectId, doc, from(licence))
    }
    const open = await names(OFL)
    expect(open.files.filter(f => f.name.endsWith('-bold.ttf')).length).toBeGreaterThan(0)
    expect(open.files.some(f => f.name.startsWith('LICENSE-'))).toBe(true)
    expect((await names(`Copyright X, with Reserved Font Name "X".\n\n${OFL}`)).files.some(f => f.name.endsWith('-bold.ttf'))).toBe(false)
    const none = await names(null)
    expect(none.files).toEqual([])
    expect(none.missing.length).toBeGreaterThan(0)
    expect(unzip(fontsZip(none)).get('README.txt')!.toString()).toContain('Not in this folder')
  })
})

describe('the folder', () => {
  it('holds the Office files and the fonts, and says when the logo is missing', () => {
    choose('letter', 'A')
    choose('slide', 'A')
    store.putFile(projectId, 'logo', 'primary', { name: 'logo-primary.svg', meta: {}, data: Buffer.from(SVG) })
    expect(builtTemplates(store, projectId, doc, '', undefined).links.map(l => l.file)).toEqual(['letter-v1.html', 'letter-v1.docx', 'slide-v1.html', 'slide-v1.pptx'])
    const made = bundle(store, projectId, doc, { files: [{ name: 'x-regular.ttf', data: font() }], missing: [] })
    const names = [...unzip(made.file).keys()]
    for (const n of ['letter-v1.docx', 'letter-v1.dotx', 'slide-v1.pptx', 'slide-v1.potx', 'fonts/x-regular.ttf', 'fonts/README.txt']) expect(names).toContain(`branding/templates/${n}`)
    expect(made.notes.join(' ')).toContain('carry the name in letters')
  })
})

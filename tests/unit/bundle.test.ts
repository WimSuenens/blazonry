import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import { beforeEach, describe, expect, it } from 'vitest'
import { DatabaseSync } from 'node:sqlite'
import { facts, setList } from '../../server/interview/brand'
import { prepareFont } from '../../server/presentation/fonts'
import { bundle } from '../../server/presentation/bundle'
import { zip } from '../../server/presentation/zip'
import { migrate, createStore } from '../../server/utils/store'
import { fullBook } from './book-fixture'
import { loadPlugin, pluginScripts } from './plugin'

// A zip read back with nothing but the format: the central directory, and the checksum of every file.
function unzip(file: Buffer): Map<string, Buffer> {
  const out = new Map<string, Buffer>()
  const end = file.lastIndexOf(Buffer.from([0x50, 0x4B, 0x05, 0x06]))
  const count = file.readUInt16LE(end + 10)
  let at = file.readUInt32LE(end + 16)
  for (let i = 0; i < count; i++) {
    expect(file.readUInt32LE(at)).toBe(0x02014B50)
    const size = file.readUInt32LE(at + 24)
    const nameLength = file.readUInt16LE(at + 28)
    const local = file.readUInt32LE(at + 42)
    const name = file.toString('utf8', at + 46, at + 46 + nameLength)
    const start = local + 30 + file.readUInt16LE(local + 26) + file.readUInt16LE(local + 28)
    const data = file.subarray(start, start + size)
    expect(zlib.crc32(data), name).toBe(file.readUInt32LE(at + 16))
    out.set(name, Buffer.from(data))
    at += 46 + nameLength
  }
  return out
}

const ttf = fs.readFileSync('branding/assets/fonts/Fraunces-Variable.ttf')
const scripts = pluginScripts(['check-showcase.mjs', 'brand.mjs'])

let store: ReturnType<typeof createStore>
let projectId: string
beforeEach(() => {
  const db = new DatabaseSync(':memory:')
  migrate(db)
  store = createStore(db)
  const owner = store.createUser({ email: 'o@example.org', name: 'o', role: 'owner' })
  projectId = store.createProject(owner.id, 'Bike shop').id
})

describe('zip', () => {
  it('stores files that read back unchanged, with their names and checksums', () => {
    const files = [{ name: 'branding/a.txt', data: Buffer.from('één') }, { name: 'branding/assets/b.bin', data: Buffer.from([0, 1, 2, 255]) }, { name: 'branding/empty', data: Buffer.alloc(0) }]
    const back = unzip(zip(files))
    expect([...back.keys()]).toEqual(files.map(f => f.name))
    for (const f of files) expect(back.get(f.name)!.equals(f.data)).toBe(true)
  })
})

describe('the branding folder', () => {
  it('holds the files of the plugin for an approved book, and the style guide with them', () => {
    const doc = fullBook('en', true)
    const { file, name, notes } = bundle(store, projectId, doc)
    expect(name).toBe('branding-bike-shop-v1.zip')
    const files = unzip(file)
    expect([...files.keys()]).toEqual(expect.arrayContaining(['branding/brand.md', 'branding/presentation.html', 'branding/style-guide.html', 'branding/brand.tokens.json', 'branding/brand.tokens.css']))
    expect(notes.join(' ')).toContain('Fraunces: no font file was added.')
    expect(files.get('branding/README.txt')!.toString()).toContain('Not complete:')
  })

  it('leaves the guide out of a draft book and says so', () => {
    const { file, notes } = bundle(store, projectId, fullBook('en', false))
    expect(unzip(file).has('branding/style-guide.html')).toBe(false)
    expect(notes[0]).toContain('style-guide.html is not in this folder')
  })

  it('puts a font with its licence text under assets/fonts, and embeds it in both pages', () => {
    const doc = fullBook('en', true)
    const prepared = prepareFont(ttf)
    store.putFile(projectId, 'font', 'heading', { name: 'fraunces.ttf', meta: { type: 'ttf' }, data: ttf })
    store.putFile(projectId, 'font-woff2', 'heading', { name: 'font.woff2', meta: { weight: prepared.weight }, data: prepared.woff2 })
    store.putFile(projectId, 'font-licence', 'heading', { name: 'LICENSE-fraunces.txt', data: Buffer.from('The licence text of Fraunces, in full.\n') })
    setList(doc, 'fonts', facts(doc).fonts.map(f => ({ role: f.role, family: f.family, licence: f.licence, file: f.role === 'heading' ? 'assets/fonts/fraunces.ttf' : f.file, fallback: f.fallback })))
    const files = unzip(bundle(store, projectId, doc).file)
    expect(files.get('branding/assets/fonts/fraunces.ttf')!.equals(ttf)).toBe(true)
    expect(files.get('branding/assets/fonts/LICENSE-fraunces.txt')!.toString()).toContain('licence text of Fraunces')
    for (const page of ['presentation.html', 'style-guide.html']) {
      const html = files.get(`branding/${page}`)!.toString()
      expect(html).toContain('@font-face { font-family: "Fraunces"')
      expect(html).toContain('Embedded in this file: Fraunces.')
      expect(html).toContain('The fonts are not embedded in this file. A device without Inter')
    }
  }, 120_000)

  it('does not embed a font whose licence text is missing, and says so in the folder', () => {
    const doc = fullBook('en', true)
    const prepared = prepareFont(ttf)
    store.putFile(projectId, 'font', 'heading', { name: 'fraunces.ttf', meta: {}, data: ttf })
    store.putFile(projectId, 'font-woff2', 'heading', { name: 'font.woff2', meta: { weight: prepared.weight }, data: prepared.woff2 })
    const { file, notes } = bundle(store, projectId, doc)
    expect(notes.join(' ')).toContain('without a licence text')
    expect(unzip(file).get('branding/presentation.html')!.toString()).not.toContain('@font-face')
  }, 120_000)

  it.skipIf(!scripts)('is a folder the plugin\'s checker accepts', async () => {
    const { checkShowcase } = await loadPlugin(scripts!, 'check-showcase.mjs')
    const files = unzip(bundle(store, projectId, fullBook('en', true)).file)
    const brand = files.get('branding/brand.md')!.toString()
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bundle-'))
    expect(checkShowcase(files.get('branding/presentation.html')!.toString(), brand, { dir })).toEqual([])
    expect(checkShowcase(files.get('branding/style-guide.html')!.toString(), brand, { guide: true, dir })).toEqual([])
  })
})

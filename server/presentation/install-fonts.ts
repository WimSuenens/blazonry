import { facts } from '../interview/brand'
import type { Doc } from '../interview/brand'
import { lookupsOff } from '../icons/library'
import type { Store } from '../utils/store'
import { MAX_FONT_BYTES, fontTypeOf, readTables } from './fonts'
import { slug } from './project-fonts'
import { zip } from './zip'

// The open fonts of a brand as files to install, for the Office templates: a program shows its own letters when the font is
// not on the computer. The file the owner added comes first; without one that installs, Fontsource has most open fonts.
export interface InstallFile { name: string, data: Buffer }
export interface Installable { files: InstallFile[], missing: string[] }

type Fetch = (url: string, init?: { signal?: AbortSignal }) => Promise<{ ok: boolean, arrayBuffer: () => Promise<ArrayBuffer> }>
const cache = new Map<string, InstallFile[]>()
export const forgetInstallFonts = () => cache.clear()

const sum = (data: Buffer) => {
  let total = 0
  for (let i = 0; i < data.length; i += 4) total = (total + (data.readUInt8(i) * 0x1000000) + ((data[i + 1] ?? 0) << 16) + ((data[i + 2] ?? 0) << 8) + (data[i + 3] ?? 0)) >>> 0
  return total
}

// The bold file of Fontsource calls itself "Regular", so a computer takes it and the regular one for the same font. This
// gives it the name and the marks of a bold.
export function namedBold(ttf: Buffer, family: string): Buffer {
  const { flavor, tables } = readTables(ttf)
  const names: [number, string][] = [[1, family], [2, 'Bold'], [3, `${family} Bold`], [4, `${family} Bold`], [6, `${family.replace(/[^A-Za-z0-9]/g, '')}-Bold`]]
  const old = tables.find(t => t.tag === 'name')?.data
  // What the file says about its maker and its licence stays.
  if (old) {
    for (let i = 0; i < old.readUInt16BE(2); i++) {
      const at = 6 + i * 12
      const id = old.readUInt16BE(at + 6)
      if (old.readUInt16BE(at) !== 3 || old.readUInt16BE(at + 4) !== 0x409 || ![0, 5, 7, 8, 9, 10, 11, 12, 13, 14].includes(id)) continue
      const start = old.readUInt16BE(4) + old.readUInt16BE(at + 10)
      names.push([id, Buffer.from(old.subarray(start, start + old.readUInt16BE(at + 8))).swap16().toString('utf16le')])
    }
  }
  names.sort((a, b) => a[0] - b[0])
  const texts = names.map(([, text]) => Buffer.from(text, 'utf16le').swap16())
  const table = Buffer.alloc(6 + names.length * 12)
  table.writeUInt16BE(names.length, 2)
  table.writeUInt16BE(table.length, 4)
  let offset = 0
  names.forEach(([id], i) => {
    ;[3, 1, 0x409, id, texts[i]!.length, offset].forEach((n, k) => table.writeUInt16BE(n, 6 + i * 12 + k * 2))
    offset += texts[i]!.length
  })
  const changed = tables.map(({ tag, data }) => {
    if (tag === 'name') return { tag, data: Buffer.concat([table, ...texts]) }
    const copy = Buffer.from(data)
    if (tag === 'OS/2') copy.writeUInt16BE((copy.readUInt16BE(62) & ~0x40) | 0x20, 62)
    if (tag === 'head') {
      copy.writeUInt16BE(copy.readUInt16BE(44) | 1, 44)
      copy.writeUInt32BE(0, 8)
    }
    return { tag, data: copy }
  })
  const power = Math.floor(Math.log2(changed.length))
  const head = Buffer.alloc(12 + changed.length * 16)
  head.writeUInt32BE(flavor, 0)
  ;[changed.length, 2 ** power * 16, power, (changed.length - 2 ** power) * 16].forEach((n, i) => head.writeUInt16BE(n, 4 + i * 2))
  let at = head.length
  const bodies = changed.map(({ tag, data }, i) => {
    head.write(tag, 12 + i * 16, 'latin1')
    ;[sum(data), at, data.length].forEach((n, k) => head.writeUInt32BE(n, 16 + i * 16 + k * 4))
    const padded = Buffer.concat([data, Buffer.alloc((4 - data.length % 4) % 4)])
    at += padded.length
    return padded
  })
  const file = Buffer.concat([head, ...bodies])
  const headAt = head.readUInt32BE(12 + changed.findIndex(t => t.tag === 'head') * 16 + 8)
  file.writeUInt32BE((0xB1B0AFBA - sum(file) + 0x100000000) % 0x100000000, headAt + 8)
  return file
}

async function fetched(family: string, fetchImpl: Fetch): Promise<InstallFile[]> {
  // Only a-z, 0-9 and hyphens reach the address.
  const id = slug(family)
  const kept = cache.get(id)
  if (kept) return kept
  if (lookupsOff()) return []
  const get = async (url: string): Promise<Buffer | null> => {
    try {
      const res = await fetchImpl(url, { signal: AbortSignal.timeout(10_000) })
      return res.ok ? Buffer.from(await res.arrayBuffer()) : null
    } catch {
      return null
    }
  }
  const font = (weight: number) => get(`https://cdn.jsdelivr.net/fontsource/fonts/${id}@latest/latin-${weight}-normal.ttf`).then(f => f && f.length <= MAX_FONT_BYTES && fontTypeOf(f) === 'ttf' ? f : null)
  const [regular, bold, licence] = await Promise.all([font(400), font(700), get(`https://cdn.jsdelivr.net/npm/@fontsource/${id}/LICENSE`)])
  // No licence text, no font: it has to travel with the files.
  if (!regular || !licence) return []
  const files = [{ name: `${id}-regular.ttf`, data: regular }, { name: `LICENSE-${id}.txt`, data: licence }]
  // A licence that reserves the name does not allow a changed file under it, so the bold stays out.
  if (bold && !/with\s+Reserved\s+Font\s+Name/i.test(licence.toString('utf8').split(/This Font Software is licensed/i)[0]!)) {
    try {
      files.push({ name: `${id}-bold.ttf`, data: namedBold(bold, family) })
    } catch { /* a file that cannot be read stays out */ }
  }
  if (cache.size >= 40) cache.delete(cache.keys().next().value!)
  cache.set(id, files)
  return files
}

export async function installableFonts(store: Store, projectId: string, doc: Doc, fetchImpl: Fetch = globalThis.fetch as unknown as Fetch): Promise<Installable> {
  const files: InstallFile[] = []
  const missing: string[] = []
  const seen = new Set<string>()
  for (const font of facts(doc).fonts) {
    if (seen.has(font.family)) continue
    seen.add(font.family)
    if (font.licence !== 'open') {
      missing.push(font.family)
      continue
    }
    const own = store.getFile(projectId, 'font', font.role)
    const licence = store.getFile(projectId, 'font-licence', font.role)
    const found = own && licence && fontTypeOf(own.data) !== 'woff2' ? [{ name: own.name, data: own.data }, { name: licence.name, data: licence.data }] : await fetched(font.family, fetchImpl)
    if (found.length) files.push(...found.filter(f => !files.some(x => x.name === f.name)))
    else missing.push(font.family)
  }
  return { files, missing }
}

export const INSTALL = `Install these fonts before you open the Word and PowerPoint templates. Without them the program shows other letters.

Windows: select the .ttf and .otf files, right-click, and choose Install.
Mac: double-click each file, and choose Install in Font Book.

Then close Word and PowerPoint, and open them again. Everybody who works with the templates does this once.
The licence of each font is the .txt file next to it.
`

export function fontsZip({ files, missing }: Installable): Buffer {
  const note = missing.length ? `\nNot in this folder: ${missing.join(', ')}. Get ${missing.length === 1 ? 'it' : 'them'} from the maker of the font.\n` : ''
  return zip([...files, { name: 'README.txt', data: Buffer.from(INSTALL + note) }])
}

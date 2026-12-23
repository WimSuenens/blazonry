import zlib from 'node:zlib'

// Open fonts with a file become @font-face rules with the font embedded as base64 woff2. This is `scripts/embed-fonts.mjs`
// of the branding plugin, without dependencies: a .ttf or .otf is wrapped into woff2 (Brotli, no table transform, so the
// glyphs are not changed), a .woff2 is used as it is, and the file is not subset. tests/unit/fonts.test.ts compares the
// wrapped bytes with the plugin's when the plugin is installed.

// Table tags that have a one-byte index in the WOFF2 directory (W3C WOFF2, section 5.1).
const KNOWN = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB', 'EBSC', 'JSTF', 'MATH', 'CBDT', 'CBLC', 'COLR', 'CPAL', 'SVG ', 'sbix', 'acnt', 'avar', 'bdat', 'bloc', 'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar', 'gvar', 'hsty', 'just', 'lcar', 'mort', 'morx', 'opbd', 'prop', 'trak', 'Zapf', 'Silf', 'Glat', 'Gloc', 'Feat', 'Sill']
export const LARGE = 200_000 // bytes of base64 above which a font is reported as large
export const MAX_FONT_BYTES = 4_000_000

export type FontType = 'ttf' | 'otf' | 'woff2'

const pad4 = (n: number) => (n + 3) & ~3

function base128(n: number): Buffer {
  const out = [n & 0x7F]
  for (n = Math.floor(n / 128); n > 0; n = Math.floor(n / 128)) out.unshift((n & 0x7F) | 0x80)
  return Buffer.from(out)
}

// What the first bytes say the file is, whatever its name says. Anything else is refused.
export function fontTypeOf(file: Buffer): FontType | null {
  if (file.length < 12) return null
  const tag = file.readUInt32BE(0)
  if (tag === 0x774F4632) return 'woff2'
  if (tag === 0x4F54544F) return 'otf'
  if (tag === 0x00010000 || tag === 0x74727565) return 'ttf'
  return null
}

export function readTables(sfnt: Buffer) {
  const flavor = sfnt.readUInt32BE(0)
  if (flavor !== 0x00010000 && flavor !== 0x4F54544F && flavor !== 0x74727565) throw new Error('not a TrueType or OpenType font (a .ttc collection is not supported)')
  const count = sfnt.readUInt16BE(4)
  const tables: { tag: string, data: Buffer }[] = []
  for (let i = 0; i < count; i++) {
    const at = 12 + 16 * i
    const tag = sfnt.toString('latin1', at, at + 4)
    const offset = sfnt.readUInt32BE(at + 8)
    const length = sfnt.readUInt32BE(at + 12)
    if (offset + length > sfnt.length) throw new Error(`table "${tag}" runs past the end of the file`)
    tables.push({ tag, data: sfnt.subarray(offset, offset + length) })
  }
  return { flavor, tables }
}

export function toWoff2(sfnt: Buffer): Buffer {
  const { flavor, tables } = readTables(sfnt)
  const dir: Buffer[] = []
  for (const t of tables) {
    const index = KNOWN.indexOf(t.tag)
    // glyf and loca: transform version 3 is the null transform. Every other table: version 0 is no transform.
    const flags = index < 0 ? 0x3F : index | (t.tag === 'glyf' || t.tag === 'loca' ? 0xC0 : 0)
    dir.push(Buffer.from([flags]), index < 0 ? Buffer.from(t.tag, 'latin1') : Buffer.alloc(0), base128(t.data.length))
  }
  const body = Buffer.concat(tables.map(t => t.data))
  const compressed = zlib.brotliCompressSync(body, {
    params: {
      [zlib.constants.BROTLI_PARAM_QUALITY]: 11,
      [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_FONT,
      [zlib.constants.BROTLI_PARAM_SIZE_HINT]: body.length
    }
  })
  const directory = Buffer.concat(dir)
  const totalSfntSize = 12 + 16 * tables.length + tables.reduce((n, t) => n + pad4(t.data.length), 0)
  const length = pad4(48 + directory.length + compressed.length)
  const head = Buffer.alloc(48)
  head.write('wOF2', 0, 'latin1')
  head.writeUInt32BE(flavor, 4)
  head.writeUInt32BE(length, 8)
  head.writeUInt16BE(tables.length, 12)
  head.writeUInt32BE(totalSfntSize, 16)
  head.writeUInt32BE(compressed.length, 20)
  return Buffer.concat([head, directory, compressed, Buffer.alloc(length - 48 - directory.length - compressed.length)])
}

// The weight range a font file offers: the wght axis of a variable font, else the weight class of the OS/2 table.
export function weightOf(sfnt: Buffer): [number, number] {
  const { tables } = readTables(sfnt)
  const fvar = tables.find(t => t.tag === 'fvar')?.data
  if (fvar) {
    const first = fvar.readUInt16BE(4)
    const count = fvar.readUInt16BE(8)
    const size = fvar.readUInt16BE(10)
    for (let i = 0; i < count; i++) {
      const at = first + i * size
      if (fvar.toString('latin1', at, at + 4) === 'wght') return [Math.round(fvar.readInt32BE(at + 4) / 65536), Math.round(fvar.readInt32BE(at + 12) / 65536)]
    }
  }
  const os2 = tables.find(t => t.tag === 'OS/2')?.data
  const w = os2 && os2.length >= 6 ? os2.readUInt16BE(4) : 400
  return [w, w]
}

export function fontFace(family: string, woff2: Buffer, [lo, hi]: [number, number]): string {
  return `@font-face { font-family: "${family.replace(/["\\]/g, '')}"; font-style: normal; font-weight: ${lo === hi ? lo : `${lo} ${hi}`}; font-display: swap; src: url(data:font/woff2;base64,${woff2.toString('base64')}) format("woff2"); }`
}

export interface StoredFont { woff2: Buffer, weight: [number, number], licenceText?: string }

// What is made of an uploaded file once, so a page never wraps a font twice.
export function prepareFont(file: Buffer): { type: FontType, woff2: Buffer, weight: [number, number] } {
  const type = fontTypeOf(file)
  if (!type) throw new Error('That file is not a font. Give a .ttf, .otf or .woff2 file.')
  if (type === 'woff2') return { type, woff2: file, weight: [400, 400] }
  return { type, woff2: toWoff2(file), weight: weightOf(file) }
}

export interface FontNote { family: string, embedded: boolean, code?: 'licensed' | 'system' | 'no-file' | 'no-licence', why?: string, bytes?: number, base64?: number, weight?: [number, number], large?: boolean }

// The CSS for every open font with a stored file, and a note for every font of the brand: embedded, or why not.
export function embedFonts(fonts: { family: string, licence: string, role: string }[], stored: (role: string) => StoredFont | undefined): { css: string, notes: FontNote[] } {
  const css: string[] = []
  const notes: FontNote[] = []
  for (const x of fonts) {
    if (x.licence !== 'open') {
      notes.push({ family: x.family, embedded: false, code: x.licence === 'licensed' ? 'licensed' : 'system', why: x.licence === 'licensed' ? 'licensed fonts are never embedded' : 'a system font needs no file' })
      continue
    }
    const font = stored(x.role)
    if (!font) {
      notes.push({ family: x.family, embedded: false, code: 'no-file', why: 'no font file was added' })
      continue
    }
    if (!font.licenceText) {
      notes.push({ family: x.family, embedded: false, code: 'no-licence', why: 'no licence text was added with the font file' })
      continue
    }
    css.push(fontFace(x.family, font.woff2, font.weight))
    const base64 = Math.ceil(font.woff2.length / 3) * 4
    notes.push({ family: x.family, embedded: true, bytes: font.woff2.length, base64, weight: font.weight, large: base64 > LARGE })
  }
  return { css: css.join('\n'), notes }
}

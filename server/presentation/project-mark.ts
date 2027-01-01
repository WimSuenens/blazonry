import { createHash } from 'node:crypto'
import { facts } from '../interview/brand'
import type { Doc } from '../interview/brand'
import type { Mark } from '../templates/ooxml'
import type { Store } from '../utils/store'
import { openFont } from './open-fonts'
import { fontsOf } from './project-fonts'
import { primaryLogo } from './project-logo'

// The logo as a PNG, for programs that cannot draw it with the right letters. A browser can, so the browser of the owner
// makes the image from a drawing that carries its own font, and sends it here. It counts for one drawing: when the logo or
// its font changes, the old image is not used any more.

export const MAX_MARK_BYTES = 1_500_000
const WIDE = 1600
const TALL = 800

export function markSize(svg: string): { width: number, height: number } | null {
  const box = svg.match(/<svg\b[^>]*\sviewBox\s*=\s*"([^"]+)"/i)?.[1]?.trim().split(/[\s,]+/).map(Number)
  if (!box || box.length !== 4 || !(box[2]! > 0) || !(box[3]! > 0)) return null
  const scale = Math.min(WIDE / box[2]!, TALL / box[3]!)
  return { width: Math.max(Math.round(box[2]! * scale), 1), height: Math.max(Math.round(box[3]! * scale), 1) }
}

const headOf = (doc: Doc) => {
  const fonts = facts(doc).fonts
  return fonts.find(f => /head|display|title/i.test(f.role)) ?? fonts[0]
}

export function markKey(store: Store, projectId: string, doc: Doc): string | null {
  const svg = primaryLogo(store, projectId)
  if (!svg || !markSize(svg)) return null
  return createHash('sha256').update(JSON.stringify([svg, fontsOf(store, projectId, doc).css, headOf(doc)?.family ?? ''])).digest('hex')
}

// The drawing with its font inside and a size in pixels, for the browser to paint.
export async function markSvg(store: Store, projectId: string, doc: Doc): Promise<string | null> {
  const svg = primaryLogo(store, projectId)
  const size = svg && markSize(svg)
  if (!svg || !size) return null
  let css = fontsOf(store, projectId, doc).css
  const head = headOf(doc)
  if (head && !css.includes(head.family)) {
    const font = await openFont(head.family, 600)
    if (font) css += `@font-face{font-family:"${head.family.replace(/["\\<>]/g, '')}";src:url(data:font/woff2;base64,${font.toString('base64')}) format("woff2");font-weight:1 1000}`
  }
  return svg.replace(/<svg\b([^>]*)>/i, (_all, attrs: string) => `<svg${attrs.replace(/\s(?:width|height)\s*=\s*"[^"]*"/g, '')} width="${size.width}" height="${size.height}"><style>${css.replace(/</g, '')}</style>`)
}

// The size in the header of a PNG; null when it is something else.
export function pngSize(data: Buffer): { width: number, height: number } | null {
  if (data.length < 33 || data.readUInt32BE(0) !== 0x89504E47 || data.readUInt32BE(4) !== 0x0D0A1A0A || data.toString('latin1', 12, 16) !== 'IHDR') return null
  return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) }
}

export function markOf(store: Store, projectId: string, doc: Doc): Mark | undefined {
  const file = store.getFile(projectId, 'logo-png', 'primary')
  const size = file && pngSize(file.data)
  return file && size && file.meta.key === markKey(store, projectId, doc) ? { png: file.data, ...size } : undefined
}

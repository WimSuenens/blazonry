import { contrastRatio } from '../../app/utils/contrast'
import { zip } from '../presentation/zip'
import type { Palette } from './build'

// What a PowerPoint and a Word file share: a zip of XML parts, and a theme that holds the colours and fonts of the brand, so
// they stand in the menus of the program and a change of the theme changes every slide and style.

export const A = 'http://schemas.openxmlformats.org/drawingml/2006/main'
export const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
export const PACKAGE = 'http://schemas.openxmlformats.org/package/2006'
export const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'

// The text of a person as XML: escaped, and without the control characters XML does not allow.
export const xml = (text: string) => text
  .replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export const rgb = (hex: string) => hex.replace('#', '').toUpperCase()
const LOCALES: Record<string, string> = { en: 'en-GB', nl: 'nl-BE', fr: 'fr-BE' }
export const localeOf = (language: string) => LOCALES[language.slice(0, 2)] ?? 'en-GB'

// The logo as an image: an Office program does not draw the letters of an SVG in the font of the brand.
export interface Mark { png: Buffer, width: number, height: number }
export interface Fonts { head: string, body: string, headSerif: boolean, bodySerif: boolean, bold: boolean }

export function fontsFor(fonts: { role: string, family: string, fallback?: string }[], bold = true): Fonts {
  const head = fonts.find(f => /head|display|title/i.test(f.role)) ?? fonts[0]
  const body = fonts.find(f => /body|text/i.test(f.role)) ?? fonts[0]
  const serif = (f?: { fallback?: string }) => /(^|[^-])\bserif/.test(f?.fallback ?? '')
  return { head: head?.family ?? 'Arial', body: body?.family ?? 'Arial', headSerif: serif(head), bodySerif: serif(body), bold }
}

// A link has to read on the page; when the primary colour does not, it has the colour of the text.
export const strongOn = (p: Palette, ground: string) => contrastRatio(p.primary, ground) >= 4.5 ? p.primary : p.ink

// Six accents are required: the colours of the palette that are not text or background, primary first, and then again.
export function theme(name: string, p: Palette, colours: string[], fonts: Fonts): string {
  const others = [...new Set([p.primary, p.accent, ...colours].map(rgb))].filter(c => c !== rgb(p.paper) && c !== rgb(p.ink))
  const accents = others.length ? others : [rgb(p.ink)]
  const scheme: [string, string][] = [['dk1', rgb(p.ink)], ['lt1', rgb(p.paper)], ['dk2', rgb(p.primary)], ['lt2', rgb(p.paper)], ['accent1', rgb(p.primary)], ['accent2', rgb(p.accent)], ...[3, 4, 5, 6].map((n): [string, string] => [`accent${n}`, accents[(n - 1) % accents.length]!]), ['hlink', rgb(strongOn(p, p.paper))], ['folHlink', rgb(p.ink)]]
  const fill = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>'
  const font = (family: string, serif: boolean) => `<a:latin typeface="${xml(family)}" pitchFamily="${serif ? 18 : 34}"/><a:ea typeface=""/><a:cs typeface=""/>`
  return `${XML}<a:theme xmlns:a="${A}" name="${xml(name)}"><a:themeElements><a:clrScheme name="${xml(name)}">${scheme.map(([slot, hex]) => `<a:${slot}><a:srgbClr val="${hex}"/></a:${slot}>`).join('')}</a:clrScheme><a:fontScheme name="${xml(name)}"><a:majorFont>${font(fonts.head, fonts.headSerif)}</a:majorFont><a:minorFont>${font(fonts.body, fonts.bodySerif)}</a:minorFont></a:fontScheme><a:fmtScheme name="Plain"><a:fillStyleLst>${fill.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${[9525, 19050, 28575].map(w => `<a:ln w="${w}">${fill}</a:ln>`).join('')}</a:lnStyleLst><a:effectStyleLst>${'<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${fill.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`
}

export const relationships = (items: [type: string, target: string][]) => `${XML}<Relationships xmlns="${PACKAGE}/relationships">${items.map(([type, target], i) => `<Relationship Id="rId${i + 1}" Type="${type.startsWith('http') ? type : `${R}/${type}`}" Target="${target}"/>`).join('')}</Relationships>`

// A part with its content type; a part without one (a relationship, an image) has it from its extension.
export interface Part { name: string, type?: string, data: string | Buffer }

export function officeFile(main: string, title: string, creator: string, parts: Part[]): Buffer {
  const all: Part[] = [
    { name: '_rels/.rels', data: relationships([['officeDocument', main], [`${PACKAGE}/relationships/metadata/core-properties`, 'docProps/core.xml']]) },
    { name: 'docProps/core.xml', type: 'application/vnd.openxmlformats-package.core-properties+xml', data: `${XML}<cp:coreProperties xmlns:cp="${PACKAGE}/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${xml(title)}</dc:title><dc:creator>${xml(creator)}</dc:creator></cp:coreProperties>` },
    ...parts
  ]
  const types = `${XML}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>${all.flatMap(p => p.type ? [`<Override PartName="/${p.name}" ContentType="${p.type}"/>`] : []).join('')}</Types>`
  return zip([{ name: '[Content_Types].xml', data: types }, ...all].map(p => ({ name: p.name, data: Buffer.isBuffer(p.data) ? p.data : Buffer.from(p.data, 'utf8') })))
}

// The largest size with the proportions of the logo that fits a box, and where it starts.
export function fit(mark: Mark, box: { x: number, y: number, w: number, h: number }, align: 'left' | 'center' | 'right' = 'left') {
  const scale = Math.min(box.w / mark.width, box.h / mark.height)
  const w = Math.round(mark.width * scale)
  const h = Math.round(mark.height * scale)
  const free = box.w - w
  return { x: Math.round(box.x + (align === 'center' ? free / 2 : align === 'right' ? free : 0)), y: Math.round(box.y + (box.h - h) / 2), w, h }
}

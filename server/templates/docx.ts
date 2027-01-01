import { facts } from '../interview/brand'
import { langOf } from '../presentation/render'
import { letterPalette, logoReads, paletteOf } from './build'
import { WORDS } from './content'
import type { Block } from './layouts'
import { A, R, XML, fit, fontsFor, localeOf, officeFile, relationships, rgb, strongOn, theme, xml } from './ooxml'
import type { Part } from './ooxml'
import type { OfficeInput } from './pptx'

// A letter in Word, made from the blocks of its layout: the first page with the logo and the details of the company, a
// plainer page after it, and styles that carry the colours and fonts of the brand.

const WIDTH = 11906 // A4 in twentieths of a point
const HEIGHT = 16838
const EMU = 635 // one twentieth of a point
const CONTENT = 'application/vnd.openxmlformats-officedocument.wordprocessingml'
const NS = `xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="${R}" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="${A}" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"`

interface Look { style?: string, before?: number, after?: number, left?: number, align?: Block['align'], border?: { side: 'top' | 'bottom', hex: string }, tab?: number }
const properties = (l: Look) => `<w:pPr>${l.style ? `<w:pStyle w:val="${l.style}"/>` : ''}${l.border ? `<w:pBdr><w:${l.border.side} w:val="single" w:sz="8" w:space="8" w:color="${l.border.hex}"/></w:pBdr>` : ''}${l.tab ? `<w:tabs><w:tab w:val="right" w:pos="${l.tab}"/></w:tabs>` : ''}${l.before !== undefined || l.after !== undefined ? `<w:spacing${l.before !== undefined ? ` w:before="${Math.max(l.before, 0)}"` : ''}${l.after !== undefined ? ` w:after="${l.after}"` : ''}/>` : ''}${l.left ? `<w:ind w:left="${l.left}"/>` : ''}${l.align && l.align !== 'left' ? `<w:jc w:val="${l.align}"/>` : ''}</w:pPr>`
const run = (lines: string[]) => `<w:r>${lines.map((t, i) => `${i ? '<w:br/>' : ''}<w:t xml:space="preserve">${xml(t)}</w:t>`).join('')}</w:r>`
const para = (content: string, look: Look = {}) => `<w:p>${properties(look)}${content}</w:p>`

export function buildDocx(input: OfficeInput): Buffer {
  const f = facts(input.doc)
  const w = WORDS[langOf(f.language)]
  const locale = localeOf(f.language)
  const brand = paletteOf(f.colours)
  const p = letterPalette(brand)
  const fonts = fontsFor(f.fonts, input.bold)
  const strong = strongOn(p, p.paper)
  const [first, next] = input.layout.sections as [typeof input.layout.sections[0], typeof input.layout.sections[0]]
  const at = (role: Block['role']) => first!.blocks.find(b => b.role === role)!
  const side = Math.round(at('letter').x * WIDTH)
  const inner = WIDTH - 2 * side
  const top = Math.round(next!.blocks.find(b => b.role === 'body')!.y * HEIGHT)
  const logo = at('logo')
  const centred = logo.align === 'center'
  const line = rgb({ primary: p.primary, accent: p.accent, text: p.ink, background: p.paper }[at('rule').fill ?? 'primary'])

  const mark = input.mark && logoReads(brand, p.paper) ? input.mark : undefined
  const size = mark ? fit(mark, { x: 0, y: 0, w: logo.w * WIDTH * EMU, h: logo.h * HEIGHT * EMU }) : undefined
  const sign = size
    ? `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${size.w}" cy="${size.h}"/><wp:docPr id="1" name="${xml(w.roles.logo)}" descr="${xml(f.name)}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="1" name="logo.png"/><pic:cNvPicPr><a:picLocks noChangeAspect="1"/></pic:cNvPicPr></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${size.w}" cy="${size.h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`
    : run([f.name])
  const look = size ? 'Header' : 'Brand'
  // One line with a tab, not a table: Pages takes a table in a header apart. The details are raised to the middle of the logo.
  const raised = size ? Math.max(Math.round(size.h / EMU / 20 - 8), 0) : 0
  const header = centred
    ? para(sign, { style: look, align: 'center', after: 0 }) + para('', { style: 'Header', after: 0, border: { side: 'bottom', hex: line } })
    : para(`${sign}<w:r><w:rPr><w:position w:val="${raised}"/><w:sz w:val="17"/></w:rPr><w:tab/><w:t>${xml(w.contact)}</w:t></w:r>`, { style: look, after: 0, tab: inner })
  const details = centred ? [w.contact, w.company] : [w.company]
  const align = centred ? 'center' as const : 'left' as const
  const number = `${run([`${w.number} `])}<w:fldSimple w:instr=" PAGE "><w:r><w:t>2</w:t></w:r></w:fldSimple>`

  const recipient = at('recipient')
  const body = [
    para(run(w.recipient), { before: Math.round(recipient.y * HEIGHT) - top, after: 480, left: Math.max(Math.round(recipient.x * WIDTH) - side, 0) }),
    para(run([w.date]), { after: 360 }),
    para(run([w.subject]), { style: 'Heading1' }),
    para(run([w.salutation])),
    para(run([w.body])),
    para(run([w.body])),
    para(run([w.closing]), { before: 360, after: 840 }),
    para(run([w.name, w.job]))
  ].join('')

  const define = (id: string, name: string, pPr: string, rPr: string, next = 'Normal') => `<w:style w:type="paragraph" ${id === 'Normal' ? 'w:default="1" ' : ''}w:styleId="${id}"><w:name w:val="${name}"/>${id === 'Normal' ? '' : `<w:basedOn w:val="Normal"/><w:next w:val="${next}"/>`}<w:qFormat/><w:pPr>${pPr}</w:pPr><w:rPr>${rPr}</w:rPr></w:style>`
  const face = (kind: 'major' | 'minor') => `<w:rFonts w:asciiTheme="${kind}HAnsi" w:hAnsiTheme="${kind}HAnsi"/>`
  const bold = fonts.bold ? '<w:b/>' : ''
  const strongColour = `<w:color w:val="${rgb(strong)}" w:themeColor="${strong === p.primary ? 'accent1' : 'text1'}"/>`
  const heading = (n: number, size: number, before: number) => define(`Heading${n}`, `heading ${n}`, `<w:keepNext/><w:spacing w:before="${before}" w:after="120" w:line="264" w:lineRule="auto"/><w:outlineLvl w:val="${n - 1}"/>`, `${face('major')}${bold}${strongColour}<w:sz w:val="${size}"/>`)
  const sheet = `${XML}<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr>${face('minor')}<w:color w:val="${rgb(p.ink)}" w:themeColor="text1"/><w:sz w:val="21"/><w:szCs w:val="21"/><w:lang w:val="${locale}"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="288" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>${[
    define('Normal', 'Normal', '', ''),
    heading(1, 30, 120), heading(2, 25, 280), heading(3, 22, 240),
    define('Header', 'header', '<w:spacing w:after="0" w:line="264" w:lineRule="auto"/>', '<w:sz w:val="17"/>', 'Header'),
    define('Footer', 'footer', '<w:spacing w:after="0" w:line="264" w:lineRule="auto"/>', '<w:sz w:val="17"/>', 'Footer'),
    define('Brand', 'Brand name', '<w:spacing w:after="0"/>', `${face('major')}${bold}<w:sz w:val="36"/>`, 'Brand')
  ].join('')}</w:styles>`
  const known = (family: string, serif: boolean) => `<w:font w:name="${xml(family)}"><w:altName w:val="${serif ? 'Georgia' : 'Arial'}"/><w:family w:val="${serif ? 'roman' : 'swiss'}"/><w:pitch w:val="variable"/></w:font>`

  const parts: Part[] = [
    { name: 'word/document.xml', type: `${CONTENT}.${input.template ? 'template' : 'document'}.main+xml`, data: `${XML}<w:document ${NS}><w:body>${body}<w:sectPr><w:headerReference w:type="default" r:id="rId5"/><w:headerReference w:type="first" r:id="rId6"/><w:footerReference w:type="default" r:id="rId7"/><w:footerReference w:type="first" r:id="rId8"/><w:pgSz w:w="${WIDTH}" w:h="${HEIGHT}"/><w:pgMar w:top="${top}" w:right="${side}" w:bottom="1700" w:left="${side}" w:header="${Math.round(logo.y * HEIGHT)}" w:footer="680" w:gutter="0"/><w:titlePg/></w:sectPr></w:body></w:document>` },
    { name: 'word/_rels/document.xml.rels', data: relationships([['styles', 'styles.xml'], ['settings', 'settings.xml'], ['fontTable', 'fontTable.xml'], ['theme', 'theme/theme1.xml'], ['header', 'header1.xml'], ['header', 'header2.xml'], ['footer', 'footer1.xml'], ['footer', 'footer2.xml']]) },
    { name: 'word/styles.xml', type: `${CONTENT}.styles+xml`, data: sheet },
    { name: 'word/settings.xml', type: `${CONTENT}.settings+xml`, data: `${XML}<w:settings ${NS}><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat><w:themeFontLang w:val="${locale}"/></w:settings>` },
    { name: 'word/fontTable.xml', type: `${CONTENT}.fontTable+xml`, data: `${XML}<w:fonts ${NS}>${known(fonts.head, fonts.headSerif)}${fonts.body === fonts.head ? '' : known(fonts.body, fonts.bodySerif)}</w:fonts>` },
    { name: 'word/theme/theme1.xml', type: 'application/vnd.openxmlformats-officedocument.theme+xml', data: theme(`${f.name} v${f.version}`, p, f.colours.map(c => c.hex), fonts) },
    { name: 'word/header1.xml', type: `${CONTENT}.header+xml`, data: `${XML}<w:hdr ${NS}>${para(run([f.name]), { style: 'Header', align })}</w:hdr>` },
    { name: 'word/header2.xml', type: `${CONTENT}.header+xml`, data: `${XML}<w:hdr ${NS}>${header}</w:hdr>` },
    ...(mark ? [{ name: 'word/_rels/header2.xml.rels', data: relationships([['image', 'media/logo.png']]) }, { name: 'word/media/logo.png', data: mark.png }] : []),
    { name: 'word/footer1.xml', type: `${CONTENT}.footer+xml`, data: `${XML}<w:ftr ${NS}>${para(number, { style: 'Footer', align, border: { side: 'top', hex: line } })}</w:ftr>` },
    { name: 'word/footer2.xml', type: `${CONTENT}.footer+xml`, data: `${XML}<w:ftr ${NS}>${para(run(details), { style: 'Footer', align, border: { side: 'top', hex: line } })}</w:ftr>` }
  ]
  return officeFile('word/document.xml', `${f.name} · ${w.types.letter} · ${w.example}`, f.name, parts)
}

import { facts } from '../interview/brand'
import { langOf } from '../presentation/render'
import { letterPalette, logoReads, paletteOf, readableOn } from './build'
import { WORDS } from './content'
import type { Block, TypeId } from './layouts'
import { A, R, XML, fit, fontsFor, localeOf, officeFile, relationships, rgb, strongOn, theme, xml } from './ooxml'
import type { Part } from './ooxml'
import type { OfficeInput } from './pptx'

// A letter, a quote or a report in Word, made from the blocks of its layout: the first page with the logo and the details of
// the company, a plainer page after it, and styles that carry the colours and fonts of the brand.

const WIDTH = 11906 // A4 in twentieths of a point
const HEIGHT = 16838
const EMU = 635 // one twentieth of a point
const CONTENT = 'application/vnd.openxmlformats-officedocument.wordprocessingml'
const NS = `xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="${R}" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="${A}" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"`

interface Look { style?: string, before?: number, after?: number, left?: number, align?: Block['align'], border?: { side: 'top' | 'bottom', hex: string }, tab?: number, pageBreak?: boolean }
const properties = (l: Look) => `<w:pPr>${l.style ? `<w:pStyle w:val="${l.style}"/>` : ''}${l.pageBreak ? '<w:pageBreakBefore/>' : ''}${l.border ? `<w:pBdr><w:${l.border.side} w:val="single" w:sz="8" w:space="8" w:color="${l.border.hex}"/></w:pBdr>` : ''}${l.tab ? `<w:tabs><w:tab w:val="right" w:pos="${l.tab}"/></w:tabs>` : ''}${l.before !== undefined || l.after !== undefined ? `<w:spacing${l.before !== undefined ? ` w:before="${Math.max(l.before, 0)}"` : ''}${l.after !== undefined ? ` w:after="${l.after}"` : ''}/>` : ''}${l.left ? `<w:ind w:left="${l.left}"/>` : ''}${l.align && l.align !== 'left' ? `<w:jc w:val="${l.align}"/>` : ''}</w:pPr>`
const run = (lines: string[]) => `<w:r>${lines.map((t, i) => `${i ? '<w:br/>' : ''}<w:t xml:space="preserve">${xml(t)}</w:t>`).join('')}</w:r>`
const para = (content: string, look: Look = {}) => `<w:p>${properties(look)}${content}</w:p>`

export function buildDocx(input: OfficeInput & { type: TypeId }): Buffer {
  const f = facts(input.doc)
  const w = WORDS[langOf(f.language)]
  const locale = localeOf(f.language)
  const brand = paletteOf(f.colours)
  const p = letterPalette(brand)
  const fonts = fontsFor(f.fonts, input.bold)
  const strong = strongOn(p, p.paper)
  const [first, next] = input.layout.sections as [typeof input.layout.sections[0], typeof input.layout.sections[0]]
  const find = (role: Block['role']) => first!.blocks.find(b => b.role === role)
  const at = (role: Block['role']) => find(role)!
  const side = Math.round(at('company').x * WIDTH)
  const inner = WIDTH - 2 * side
  const top = Math.round(next!.blocks.find(b => b.role === 'body' || b.role === 'section')!.y * HEIGHT)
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
    ? para(sign, { style: look, align: 'center', after: 0 }) + (input.type === 'report' ? '' : para('', { style: 'Header', after: 0, border: { side: 'bottom', hex: line } }))
    : !find('contact') ? para(sign, { style: look, after: 0 }) : para(`${sign}<w:r><w:rPr><w:position w:val="${raised}"/><w:sz w:val="17"/></w:rPr><w:tab/><w:t>${xml(w.contact)}</w:t></w:r>`, { style: look, after: 0, tab: inner })
  const details = centred && find('contact') ? [w.contact, w.company] : [w.company]
  const align = centred ? 'center' as const : 'left' as const
  const number = `${run([`${w.number} `])}<w:fldSimple w:instr=" PAGE "><w:r><w:t>2</w:t></w:r></w:fldSimple>`

  // The colours and lines stand in every table itself as well as in the style: Pages and others do not read them from there.
  const onPrimary = readableOn({ ...brand, paper: p.paper, ink: p.ink }, p.primary)
  const edge = (side: string, size: number, hex: string) => `<w:${side} w:val="single" w:sz="${size}" w:space="0" w:color="${hex}"/>`
  const cell = (width: number, content: string, extra = '') => `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/>${extra}</w:tcPr>${content}</w:tc>`
  const grid = (widths: number[], rows: string, style = '') => `<w:tbl><w:tblPr>${style ? `<w:tblStyle w:val="${style}"/>` : ''}<w:tblW w:w="${widths.reduce((a, b) => a + b, 0)}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar>${style ? '<w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/>' : '<w:left w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/>'}</w:tblCellMar>${style ? '<w:tblLook w:val="0420" w:firstRow="1" w:lastRow="0" w:firstColumn="0" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/>' : ''}</w:tblPr><w:tblGrid>${widths.map(x => `<w:gridCol w:w="${x}"/>`).join('')}</w:tblGrid>${rows}</w:tbl>`
  const columns = (shares: number[]) => {
    const widths = shares.map(x => Math.floor(x * inner))
    widths[0]! += inner - widths.reduce((a, b) => a + b, 0)
    return widths
  }
  function table([names, ...rows]: string[][], totals: string[][], shares: number[]): string {
    const widths = columns(shares)
    const text = (t: string, i: number, rPr = '') => `<w:p>${properties({ style: 'TableText', align: i ? 'right' : 'left' })}<w:r>${rPr ? `<w:rPr>${rPr}</w:rPr>` : ''}<w:t>${xml(t)}</w:t></w:r></w:p>`
    const row = (cells: string[], borders: string, rPr = '', shade = '', head = false) => `<w:tr><w:trPr><w:cantSplit/>${head ? '<w:tblHeader/>' : ''}</w:trPr>${cells.map((c, i) => cell(widths[i]!, text(c, i, rPr), `${borders ? `<w:tcBorders>${borders}</w:tcBorders>` : ''}${shade ? `<w:shd w:val="clear" w:color="auto" w:fill="${shade}"/>` : ''}`)).join('')}</w:tr>`
    return grid(widths, row(names!, '', `<w:b/><w:color w:val="${rgb(onPrimary)}"/>`, rgb(p.primary), true)
      + rows.map(r => row(r, edge('bottom', 4, rgb(p.ink)))).join('')
      + totals.map(([name, sum], i) => i === totals.length - 1 ? row([name!, '', '', sum!], edge('top', 12, rgb(p.primary)), '<w:b/>') : row([name!, '', '', sum!], '')).join(''), 'BrandTable')
  }

  const recipient = find('recipient')
  const start = (block: Block) => Math.round(block.y * HEIGHT) - top
  const indent = (block: Block) => Math.max(Math.round(block.x * WIDTH) - side, 0)
  const address = (before?: number, after = 480) => para(run(w.recipient), { before, after, left: indent(recipient!) })
  const bullets = w.points.map(x => para(run([x]), { style: 'ListBullet' })).join('')

  function letterBody() {
    return [address(start(recipient!)), para(run([w.date]), { after: 360 }), para(run([w.subject]), { style: 'Heading1' }), para(run([w.salutation])), para(run([w.body])), para(run([w.body])), para(run([w.closing]), { before: 360, after: 840 }), para(run([w.name, w.job]))].join('')
  }
  function quoteBody() {
    const title = (before?: number) => para(run([w.quote]), { style: 'Title', before, after: 160 })
    const details = para(run(w.details), { after: 0 })
    const beside = columns([(recipient!.x - at('details').x) / at('table').w, 1 - (recipient!.x - at('details').x) / at('table').w])
    const head = indent(recipient!)
      ? title(start(at('heading'))) + grid(beside, `<w:tr>${cell(beside[0]!, details)}${cell(beside[1]!, para(run(w.recipient), { after: 0 }))}</w:tr>`) + para('', { after: 240 })
      : address(start(recipient!), 360) + title() + details + para('', { after: 120 })
    return head + table(w.prices, w.totals, [0.52, 0.14, 0.17, 0.17]) + para(run([w.terms]), { before: 480, after: 480 }) + para(run([w.agreed]), { after: 840 }) + para('', { border: { side: 'bottom', hex: rgb(p.ink) } })
  }
  function reportBody() {
    const field = find('field')
    const centre = at('heading').align
    const shade = rgb(p.primary)
    const ink = `<w:rPr><w:color w:val="${rgb(onPrimary)}"/></w:rPr>`
    const gap = Math.round(0.03 * HEIGHT)
    const title = field
      ? para('', { after: start(field) }) + grid([inner], `<w:tr>${cell(inner, para(run([w.report]).replace('<w:r>', `<w:r>${ink}`), { style: 'Title', before: gap, left: gap }) + para(run([w.subtitle]).replace('<w:r>', `<w:r>${ink}`), { style: 'Subtitle', after: gap, left: gap }), `<w:shd w:val="clear" w:color="auto" w:fill="${shade}"/>`)}</w:tr>`)
      : para(run([w.report]), { style: 'Title', align: centre, before: start(at('heading')), after: 240, border: { side: 'bottom', hex: line } }) + para(run([w.subtitle]), { style: 'Subtitle', align: centre })
    return title
      + para(run([w.chapter]), { style: 'Heading1', pageBreak: true }) + para(run([w.body]))
      + para(run([w.paragraph]), { style: 'Heading2' }) + para(run([w.body])) + bullets
      + para(run([w.callout]), { style: 'Quote' })
      + table(w.figures, [], [0.5, 0.25, 0.25]) + para(run([w.caption]), { style: 'Caption' })
  }
  const body = input.type === 'quote' ? quoteBody() : input.type === 'report' ? reportBody() : letterBody()

  const define = (id: string, name: string, pPr: string, rPr: string, next = 'Normal') => `<w:style w:type="paragraph" ${id === 'Normal' ? 'w:default="1" ' : ''}w:styleId="${id}"><w:name w:val="${name}"/>${id === 'Normal' ? '' : `<w:basedOn w:val="Normal"/><w:next w:val="${next}"/>`}<w:qFormat/><w:pPr>${pPr}</w:pPr><w:rPr>${rPr}</w:rPr></w:style>`
  const face = (kind: 'major' | 'minor') => `<w:rFonts w:asciiTheme="${kind}HAnsi" w:hAnsiTheme="${kind}HAnsi"/>`
  const bold = fonts.bold ? '<w:b/>' : ''
  const strongColour = `<w:color w:val="${rgb(strong)}" w:themeColor="${strong === p.primary ? 'accent1' : 'text1'}"/>`
  const heading = (n: number, size: number, before: number) => define(`Heading${n}`, `heading ${n}`, `<w:keepNext/><w:spacing w:before="${before}" w:after="120" w:line="264" w:lineRule="auto"/><w:outlineLvl w:val="${n - 1}"/>`, `${face('major')}${bold}${strongColour}<w:sz w:val="${size}"/>`)
  const sheet = `${XML}<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr>${face('minor')}<w:color w:val="${rgb(p.ink)}" w:themeColor="text1"/><w:sz w:val="21"/><w:szCs w:val="21"/><w:lang w:val="${locale}"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="288" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>${[
    define('Normal', 'Normal', '', ''),
    heading(1, 30, 120), heading(2, 25, 280), heading(3, 22, 240),
    define('Title', 'Title', '<w:spacing w:after="160" w:line="240" w:lineRule="auto"/>', `${face('major')}${bold}<w:sz w:val="${input.type === 'report' ? 64 : 50}"/>`),
    define('Subtitle', 'Subtitle', '<w:spacing w:after="160"/>', '<w:sz w:val="25"/>'),
    define('ListBullet', 'List Bullet', '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr><w:spacing w:after="60"/><w:contextualSpacing/>', '', 'ListBullet'),
    define('ListNumber', 'List Number', '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="2"/></w:numPr><w:spacing w:after="60"/><w:contextualSpacing/>', '', 'ListNumber'),
    define('Quote', 'Quote', `<w:pBdr><w:left w:val="single" w:sz="24" w:space="12" w:color="${rgb(p.primary)}"/></w:pBdr><w:spacing w:before="240" w:after="360"/><w:ind w:left="284"/>`, '<w:sz w:val="25"/>'),
    define('Caption', 'caption', '<w:spacing w:before="100" w:after="240"/>', '<w:sz w:val="17"/>'),
    define('TableText', 'Table text', '<w:spacing w:before="70" w:after="70" w:line="264" w:lineRule="auto"/>', '<w:sz w:val="20"/>', 'TableText'),
    define('Header', 'header', '<w:spacing w:after="0" w:line="264" w:lineRule="auto"/>', '<w:sz w:val="17"/>', 'Header'),
    define('Footer', 'footer', '<w:spacing w:after="0" w:line="264" w:lineRule="auto"/>', '<w:sz w:val="17"/>', 'Footer'),
    define('Brand', 'Brand name', '<w:spacing w:after="0"/>', `${face('major')}${bold}<w:sz w:val="36"/>`, 'Brand')
  ].join('')}<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style><w:style w:type="table" w:customStyle="1" w:styleId="BrandTable"><w:name w:val="${xml(f.name.replace(/[,;]/g, ' '))} ${xml(w.roles.table)}"/><w:basedOn w:val="TableNormal"/><w:qFormat/><w:tblPr><w:tblBorders>${edge('bottom', 4, rgb(p.ink))}${edge('insideH', 4, rgb(p.ink))}</w:tblBorders></w:tblPr><w:tblStylePr w:type="firstRow"><w:rPr><w:b/><w:color w:val="${rgb(onPrimary)}"/></w:rPr><w:tcPr><w:shd w:val="clear" w:color="auto" w:fill="${rgb(p.primary)}"/></w:tcPr></w:tblStylePr></w:style></w:styles>`
  const list = (id: number, format: string, text: string) => `<w:abstractNum w:abstractNumId="${id}"><w:multiLevelType w:val="singleLevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="${format}"/><w:lvlText w:val="${text}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="397" w:hanging="284"/></w:pPr></w:lvl></w:abstractNum>`
  const numbering = `${XML}<w:numbering ${NS}>${list(0, 'bullet', '•')}${list(1, 'decimal', '%1.')}<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num></w:numbering>`
  const known = (family: string, serif: boolean) => `<w:font w:name="${xml(family)}"><w:altName w:val="${serif ? 'Georgia' : 'Arial'}"/><w:family w:val="${serif ? 'roman' : 'swiss'}"/><w:pitch w:val="variable"/></w:font>`

  const parts: Part[] = [
    { name: 'word/document.xml', type: `${CONTENT}.${input.template ? 'template' : 'document'}.main+xml`, data: `${XML}<w:document ${NS}><w:body>${body}<w:sectPr><w:headerReference w:type="default" r:id="rId5"/><w:headerReference w:type="first" r:id="rId6"/><w:footerReference w:type="default" r:id="rId7"/><w:footerReference w:type="first" r:id="rId8"/><w:pgSz w:w="${WIDTH}" w:h="${HEIGHT}"/><w:pgMar w:top="${top}" w:right="${side}" w:bottom="1700" w:left="${side}" w:header="${Math.round(logo.y * HEIGHT)}" w:footer="680" w:gutter="0"/><w:titlePg/></w:sectPr></w:body></w:document>` },
    { name: 'word/_rels/document.xml.rels', data: relationships([['styles', 'styles.xml'], ['settings', 'settings.xml'], ['fontTable', 'fontTable.xml'], ['theme', 'theme/theme1.xml'], ['header', 'header1.xml'], ['header', 'header2.xml'], ['footer', 'footer1.xml'], ['footer', 'footer2.xml'], ['numbering', 'numbering.xml']]) },
    { name: 'word/numbering.xml', type: `${CONTENT}.numbering+xml`, data: numbering },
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
  return officeFile('word/document.xml', `${f.name} · ${w.types[input.type]} · ${w.example}`, f.name, parts)
}

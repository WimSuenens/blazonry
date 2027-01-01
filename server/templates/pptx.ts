import { facts } from '../interview/brand'
import type { Doc } from '../interview/brand'
import { langOf } from '../presentation/render'
import { coreOf, groundAt, logoReads, paletteOf, readableOn, scaleOf } from './build'
import type { Palette } from './build'
import { WORDS } from './content'
import type { Block, Layout, Section } from './layouts'
import { A, R, XML, fit, fontsFor, localeOf, officeFile, relationships, theme, xml } from './ooxml'
import type { Mark, Part } from './ooxml'

// A PowerPoint file made from the blocks of a slide layout. Every section is a real slide layout with placeholders, so a new
// slide, a slide number and a change of the theme work as in any other presentation; the slides in it are examples.

const WIDTH = 12192000
const HEIGHT = 6858000
const POINTS = 540 // the height of a slide
const CONTENT = 'application/vnd.openxmlformats-officedocument.presentationml'
const NS = `xmlns:a="${A}" xmlns:r="${R}" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"`

export interface OfficeInput { doc: Doc, layout: Layout, mark?: Mark, template: boolean, bold?: boolean }

const box = (b: Block) => ({ x: Math.round(b.x * WIDTH), y: Math.round(b.y * HEIGHT), w: Math.round(b.w * WIDTH), h: Math.round(b.h * HEIGHT) })
const frame = (b: { x: number, y: number, w: number, h: number }) => `<a:xfrm><a:off x="${b.x}" y="${b.y}"/><a:ext cx="${b.w}" cy="${b.h}"/></a:xfrm>`
const RECT = '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>'
const fillOf = (slot: string) => `<a:solidFill><a:schemeClr val="${slot}"/></a:solidFill>`
const tree = (shapes: string) => `<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>${shapes}</p:spTree>`

interface Holder { type: string, idx?: number, name: string, text: string, anchor: 'ctr' | 't', size: number, colour: string, align: 'l' | 'ctr' | 'r', at: ReturnType<typeof box> }
const ref = (h: Holder) => `<p:nvPr><p:ph type="${h.type}"${h.idx ? ` idx="${h.idx}"` : ''}/></p:nvPr>`
const NUMBER = 12
const PICTURE = 13
const field = (locale: string) => `<a:fld id="{5B0F1C9E-3D0A-4C57-9C41-7B0E5D1A2F33}" type="slidenum"><a:rPr lang="${locale}"/><a:t>‹#›</a:t></a:fld>`

export function buildPptx(input: OfficeInput): Buffer {
  const f = facts(input.doc)
  const w = WORDS[langOf(f.language)]
  const locale = localeOf(f.language)
  const p = paletteOf(f.colours)
  const fonts = fontsFor(f.fonts, input.bold)
  const core = coreOf(input.doc)
  const slot = (hex: string) => hex === p.ink ? 'tx1' : hex === p.paper ? 'bg1' : hex === p.primary ? 'accent1' : 'accent2'
  const run = (text: string) => `<a:r><a:rPr lang="${locale}"/><a:t>${xml(text)}</a:t></a:r>`

  // What a block holds for somebody who uses the layout. Fields, lines and the logo are fixed parts of it instead.
  function holderOf(block: Block, section: Section): Holder | null {
    const base = { at: box(block), align: block.align === 'center' ? 'ctr' as const : 'l' as const, colour: slot(readableOn(p, groundAt(section, block, p))), anchor: 'ctr' as const, size: Math.round((block.size ?? 0.035) * POINTS * 100) }
    switch (block.role) {
      case 'headline': return { ...base, type: section.id === 'title' ? 'ctrTitle' : 'title', name: w.roles.headline, text: core, size: Math.round(base.size * scaleOf(core)) }
      case 'kicker': return { ...base, type: 'subTitle', idx: 1, name: w.roles.kicker, text: f.name }
      case 'body': return { ...base, type: 'body', idx: 1, name: w.roles.body, text: w.body, anchor: 't' }
      case 'image': return { ...base, type: 'pic', idx: PICTURE, name: w.roles.image, text: w.photo }
      default: return null
    }
  }

  const layoutXml = (section: Section) => {
    let id = 2
    const shapes = section.blocks.map((block) => {
      const at = box(block)
      if (block.role === 'field' || block.role === 'rule') return `<p:sp><p:nvSpPr><p:cNvPr id="${id++}" name="${xml(w.roles[block.role])}"/><p:cNvSpPr/><p:nvPr userDrawn="1"/></p:nvSpPr><p:spPr>${frame(at)}${RECT}${fillOf(slot({ primary: p.primary, accent: p.accent, text: p.ink, background: p.paper }[block.fill ?? 'primary']))}<a:ln><a:noFill/></a:ln></p:spPr></p:sp>`
      if (block.role === 'logo') {
        const ground = groundAt(section, block, p)
        if (input.mark && logoReads(p, ground)) return `<p:pic><p:nvPicPr><p:cNvPr id="${id++}" name="${xml(w.roles.logo)}" descr="${xml(f.name)}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr userDrawn="1"/></p:nvPicPr><p:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>${frame(fit(input.mark, at, block.align))}${RECT}</p:spPr></p:pic>`
        const size = Math.max(Math.floor(Math.min(block.h * POINTS * 0.7, block.w * 960 / (Math.max(f.name.length, 1) * 0.6))), 8) * 100
        return `<p:sp><p:nvSpPr><p:cNvPr id="${id++}" name="${xml(w.roles.logo)}"/><p:cNvSpPr txBox="1"/><p:nvPr userDrawn="1"/></p:nvSpPr><p:spPr>${frame(at)}${RECT}<a:noFill/></p:spPr><p:txBody><a:bodyPr wrap="none" lIns="0" tIns="0" rIns="0" bIns="0" anchor="ctr"/><a:lstStyle/><a:p><a:pPr algn="${block.align === 'center' ? 'ctr' : block.align === 'right' ? 'r' : 'l'}"/><a:r><a:rPr lang="${locale}" sz="${size}" b="${fonts.bold ? 1 : 0}">${fillOf(slot(readableOn(p, ground)))}<a:latin typeface="+mj-lt"/></a:rPr><a:t>${xml(f.name)}</a:t></a:r></a:p></p:txBody></p:sp>`
      }
      const h = holderOf(block, section)
      if (!h) return ''
      return `<p:sp><p:nvSpPr><p:cNvPr id="${id++}" name="${xml(h.name)}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr>${ref(h)}</p:nvSpPr><p:spPr>${frame(h.at)}</p:spPr><p:txBody><a:bodyPr anchor="${h.anchor}"><a:normAutofit/></a:bodyPr><a:lstStyle><a:lvl1pPr marL="0" indent="0" algn="${h.align}"><a:buNone/><a:defRPr sz="${h.size}">${fillOf(h.colour)}</a:defRPr></a:lvl1pPr></a:lstStyle><a:p>${run(h.name)}</a:p></p:txBody></p:sp>`
    }).join('')
    const number = section.id === 'title' ? '' : `<p:sp><p:nvSpPr><p:cNvPr id="${id++}" name="${xml(w.number)}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="sldNum" sz="quarter" idx="${NUMBER}"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/><a:p>${field(locale)}</a:p></p:txBody></p:sp>`
    return `${XML}<p:sldLayout ${NS} preserve="1" userDrawn="1"${section.id === 'title' ? ' type="title"' : ''}><p:cSld name="${xml(w.sections[section.id] ?? section.id)}">${tree(shapes + number)}</p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`
  }

  // An example slide. An empty picture stays a placeholder: PowerPoint asks for the photo there and prints nothing.
  const slideXml = (section: Section) => {
    let id = 2
    const shapes = section.blocks.map((block) => {
      const h = holderOf(block, section)
      if (!h) return ''
      const text = h.type === 'pic' ? '' : `<p:txBody><a:bodyPr/><a:lstStyle/><a:p>${run(h.text)}</a:p></p:txBody>`
      return `<p:sp><p:nvSpPr><p:cNvPr id="${id++}" name="${xml(h.name)}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr>${ref(h)}</p:nvSpPr><p:spPr/>${text}</p:sp>`
    }).join('')
    const number = section.id === 'title' ? '' : `<p:sp><p:nvSpPr><p:cNvPr id="${id++}" name="${xml(w.number)}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="sldNum" sz="quarter" idx="${NUMBER}"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/><a:p>${field(locale)}</a:p></p:txBody></p:sp>`
    return `${XML}<p:sld ${NS}><p:cSld>${tree(shapes + number)}</p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`
  }

  const sections = input.layout.sections
  const title = `${f.name} · ${w.types.slide} · ${w.example}`
  const layoutRels = relationships([['slideMaster', '../slideMasters/slideMaster1.xml'], ...(input.mark ? [['image', '../media/logo.png'] as [string, string]] : [])])
  const parts: Part[] = [
    { name: 'ppt/presentation.xml', type: `${CONTENT}.${input.template ? 'template' : 'presentation'}.main+xml`, data: `${XML}<p:presentation ${NS} saveSubsetFonts="1"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${sections.map((_s, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 3}"/>`).join('')}</p:sldIdLst><p:sldSz cx="${WIDTH}" cy="${HEIGHT}"/><p:notesSz cx="${HEIGHT}" cy="9144000"/></p:presentation>` },
    { name: 'ppt/_rels/presentation.xml.rels', data: relationships([['slideMaster', 'slideMasters/slideMaster1.xml'], ['theme', 'theme/theme1.xml'], ...sections.map((_s, i): [string, string] => ['slide', `slides/slide${i + 1}.xml`])]) },
    { name: 'ppt/theme/theme1.xml', type: 'application/vnd.openxmlformats-officedocument.theme+xml', data: theme(`${f.name} v${f.version}`, p, f.colours.map(c => c.hex), fonts) },
    { name: 'ppt/slideMasters/slideMaster1.xml', type: `${CONTENT}.slideMaster+xml`, data: masterXml(sections, p, { title: w.roles.headline, body: w.roles.body, number: w.number }, fonts.bold, locale) },
    { name: 'ppt/slideMasters/_rels/slideMaster1.xml.rels', data: relationships([...sections.map((_s, i): [string, string] => ['slideLayout', `../slideLayouts/slideLayout${i + 1}.xml`]), ['theme', '../theme/theme1.xml']]) },
    ...sections.flatMap((section, i): Part[] => [
      { name: `ppt/slideLayouts/slideLayout${i + 1}.xml`, type: `${CONTENT}.slideLayout+xml`, data: layoutXml(section) },
      { name: `ppt/slideLayouts/_rels/slideLayout${i + 1}.xml.rels`, data: layoutRels },
      { name: `ppt/slides/slide${i + 1}.xml`, type: `${CONTENT}.slide+xml`, data: slideXml(section) },
      { name: `ppt/slides/_rels/slide${i + 1}.xml.rels`, data: relationships([['slideLayout', `../slideLayouts/slideLayout${i + 1}.xml`]]) }
    ]),
    ...(input.mark ? [{ name: 'ppt/media/logo.png', data: input.mark.png }] : [])
  ]
  return officeFile('ppt/presentation.xml', title, f.name, parts)
}

function masterXml(sections: Section[], p: Palette, names: { title: string, body: string, number: string }, bold: boolean, locale: string): string {
  const holder = (id: number, type: string, idx: number, name: string, at: { x: number, y: number, w: number, h: number }, anchor: string, style = '', content = '') => `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${xml(name)}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="${type}"${idx ? ` idx="${idx}"` : ''}/></p:nvPr></p:nvSpPr><p:spPr>${frame(at)}${RECT}</p:spPr><p:txBody><a:bodyPr lIns="0" tIns="0" rIns="0" bIns="0" anchor="${anchor}"><a:normAutofit/></a:bodyPr><a:lstStyle>${style}</a:lstStyle><a:p>${content || `<a:r><a:rPr lang="${locale}"/><a:t>${xml(name)}</a:t></a:r>`}</a:p></p:txBody></p:sp>`
  const part = (x: number, y: number, w: number, h: number) => ({ x: Math.round(x * WIDTH), y: Math.round(y * HEIGHT), w: Math.round(w * WIDTH), h: Math.round(h * HEIGHT) })
  const left = Math.max(...sections.flatMap(s => s.blocks.filter(b => b.role === 'headline').map(b => b.x)).slice(-1))
  const shapes = holder(2, 'title', 0, names.title, part(left, 0.1, 1 - 2 * left, 0.12), 'ctr')
    + holder(3, 'body', 1, names.body, part(left, 0.28, 1 - 2 * left, 0.55), 't')
    + holder(4, 'sldNum', NUMBER, names.number, part(left, 0.91, 0.1, 0.04), 'ctr', `<a:lvl1pPr algn="l"><a:defRPr sz="1100">${fillOf('tx1')}</a:defRPr></a:lvl1pPr>`, field(locale))
  // The first level is running text, the next ones are lists.
  const level = (n: number, size: number, mark: string) => `<a:lvl${n}pPr marL="${mark ? (n - 1) * 285750 : 0}" indent="${mark ? -285750 : 0}" algn="l"><a:lnSpc><a:spcPct val="115000"/></a:lnSpc><a:spcBef><a:spcPts val="600"/></a:spcBef>${mark ? `<a:buFont typeface="Arial"/><a:buChar char="${mark}"/>` : '<a:buNone/>'}<a:defRPr sz="${size}">${fillOf('tx1')}<a:latin typeface="+mn-lt"/></a:defRPr></a:lvl${n}pPr>`
  return `${XML}<p:sldMaster ${NS}><p:cSld><p:bg><p:bgPr>${fillOf('bg1')}<a:effectLst/></p:bgPr></p:bg>${tree(shapes)}</p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst>${sections.map((_s, i) => `<p:sldLayoutId id="${2147483649 + i}" r:id="rId${i + 1}"/>`).join('')}</p:sldLayoutIdLst><p:txStyles><p:titleStyle><a:lvl1pPr algn="l"><a:lnSpc><a:spcPct val="100000"/></a:lnSpc><a:buNone/><a:defRPr sz="3800" b="${bold ? 1 : 0}">${fillOf('tx1')}<a:latin typeface="+mj-lt"/></a:defRPr></a:lvl1pPr></p:titleStyle><p:bodyStyle>${level(1, 1900, '')}${level(2, 1800, '•')}${level(3, 1600, '–')}</p:bodyStyle><p:otherStyle><a:lvl1pPr><a:defRPr sz="1800">${fillOf('tx1')}<a:latin typeface="+mn-lt"/></a:defRPr></a:lvl1pPr></p:otherStyle></p:txStyles></p:sldMaster>`
}

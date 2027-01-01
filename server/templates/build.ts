import { contrastRatio } from '../../app/utils/contrast'
import { lineOf } from '../../app/utils/scene'
import { decisionsOf, facts } from '../interview/brand'
import type { Doc } from '../interview/brand'
import { inlineLogo } from '../drawing/logo'
import { esc, fontStack, langOf } from '../presentation/render'
import { WORDS } from './content'
import { CATALOGUE } from './layouts'
import { fit } from './ooxml'
import type { Mark } from './ooxml'
import type { Block, Fill, Layout, Office, Section, TypeId } from './layouts'

// The HTML file of a template and the lo-fi mockup of a layout, made from the blocks of the layout and the brand book. A
// template uses only colours of the palette and fonts of the brand, and says it is an example.

export interface Palette { paper: string, ink: string, primary: string, accent: string }

export function paletteOf(colours: { role: string, hex: string }[]): Palette {
  const by = (pattern: RegExp) => colours.find(c => pattern.test(c.role))?.hex
  const paper = by(/background|paper|surface/i) ?? colours[0]?.hex ?? '#FFFFFF'
  const ink = by(/text|ink|foreground/i) ?? colours.find(c => c.hex !== paper)?.hex ?? '#111111'
  const primary = by(/primary|brand/i) ?? ink
  const accent = by(/accent|highlight|secondary/i) ?? primary
  return { paper, ink, primary, accent }
}

// The font stack of a role. A book with one font uses it for both: the first family is always a font of the brand.
function stackFor(fonts: { role: string, family: string, fallback?: string }[], roles: RegExp, fallback: string) {
  const own = fonts.filter(f => roles.test(f.role))
  return inline(fontStack(own.length ? own : fonts.slice(0, 1), /./, fallback))
}

// The colour behind a block: the last colour field that holds its centre, else the paper.
export function groundAt(section: Section, block: Block, p: Palette): string {
  const cx = block.x + block.w / 2
  const cy = block.y + block.h / 2
  const under = section.blocks.filter(b => b !== block && (b.role === 'field' || (b.fill && b.kind === 'box')) && cx >= b.x && cx <= b.x + b.w && cy >= b.y && cy <= b.y + b.h)
  const top = under[under.length - 1]
  return top ? fillHex(p, top.fill ?? 'primary') : p.paper
}

const fillHex = (p: Palette, fill: Fill) => ({ primary: p.primary, accent: p.accent, text: p.ink, background: p.paper })[fill]
// The palette colour a text reads best in on a given ground.
export const readableOn = (p: Palette, ground: string) => contrastRatio(p.ink, ground) >= contrastRatio(p.paper, ground) ? p.ink : p.paper

// A logo is drawn for the background of the brand. On a ground that is far from it (a field in the primary colour) the name
// stands there in letters that read.
export const logoReads = (p: Palette, ground: string) => contrastRatio(ground, p.paper) < 1.6
// A letter in Word is printed on white paper, whatever background the brand has.
export function letterPalette(p: Palette): Palette {
  const paper = '#FFFFFF'
  return { ...p, paper, ink: contrastRatio(p.ink, paper) >= 4.5 ? p.ink : p.paper }
}
// The line itself, as a customer reads it: without a label such as "Core line:" and without the quotation marks.
export function coreOf(doc: Doc): string {
  const core = decisionsOf(doc).find(d => d.section === 'Core message')
  return core ? lineOf(core.text) : facts(doc).name
}
export const scaleOf = (text: string) => (text.length > 70 ? 0.7 : text.length > 40 ? 0.85 : 1)

export const officeName = (type: TypeId, version: number, draft: boolean, kind: Office) => fileName(type, version, draft).replace(/html$/, kind)
export const fileName = (type: TypeId, version: number, draft: boolean) => `${type}-v${version}${draft ? '-draft' : ''}.html`

export interface BuildInput { doc: Doc, type: TypeId, layout: Layout, fontsCss: string, logo?: string, mark?: Mark }

// A font stack inside a style attribute: single quotes, so the attribute needs no escaping and a checker reads the family.
const inline = (stack: string) => stack.replace(/"/g, '\'')
const pct = (n: number) => `${Math.round(n * 10000) / 100}%`

function blockHtml(block: Block, section: Section, input: BuildInput, p: Palette, index: { fact: number }): string {
  const f = facts(input.doc)
  const w = WORDS[langOf(f.language)]
  const head = stackFor(f.fonts, /head|display|title/i, 'system-ui, sans-serif')
  const body = stackFor(f.fonts, /body|text/i, 'system-ui, sans-serif')
  const core = coreOf(input.doc)
  const position = `position:absolute;left:${pct(block.x)};top:${pct(block.y)};width:${pct(block.w)};height:${pct(block.h)};`
  const ground = block.fill ? fillHex(p, block.fill) : groundAt(section, block, p)
  const px = (size: number, factor = 1) => `${Math.round(size * section.height * factor)}px`
  const align = block.align === 'center' || block.align === 'right' ? `text-align:${block.align};` : ''
  switch (block.role) {
    case 'logo': {
      const content = input.logo && logoReads(paletteOf(f.colours), ground)
        ? inlineLogo(input.logo).replace('xMinYMid', block.align === 'center' ? 'xMidYMid' : block.align === 'right' ? 'xMaxYMid' : 'xMinYMid')
        : `<span style="font-family:${head};font-weight:600;font-size:${Math.max(Math.floor(Math.min(section.height * block.h * 0.7, section.width * block.w / (Math.max(f.name.length, 1) * 0.6))), 10)}px;line-height:1;white-space:nowrap;color:${readableOn(p, ground)}">${esc(f.name)}</span>`
      return `<div class="b" style="${position}display:flex;align-items:center;${block.align === 'center' ? 'justify-content:center;' : block.align === 'right' ? 'justify-content:flex-end;' : ''}">${content}</div>`
    }
    case 'headline': case 'quote': {
      const text = core
      const colour = readableOn(p, ground)
      return `<div class="b" style="${position}display:flex;align-items:center;${align}font-family:${head};font-weight:600;line-height:1.08;font-size:${px(block.size ?? 0.08, scaleOf(text))};color:${colour};">${block.role === 'quote' ? '“' : ''}${esc(text)}${block.role === 'quote' ? '”' : ''}</div>`
    }
    case 'kicker': case 'name': case 'job': case 'body': case 'attribution': case 'contact': case 'fact': case 'recipient': case 'company': case 'number': case 'details': case 'subtitle': {
      const text = block.role === 'kicker' ? f.name : block.role === 'name' ? w.name : block.role === 'job' ? w.job : block.role === 'attribution' ? w.attribution : block.role === 'contact' ? w.contact : block.role === 'fact' ? w.facts[index.fact++ % 3]! : block.role === 'recipient' ? w.recipient.join('\n') : block.role === 'details' ? w.details.join('\n') : block.role === 'subtitle' ? w.subtitle : block.role === 'company' ? w.company : block.role === 'number' ? `${w.number} 2` : w.body
      const colour = readableOn(p, ground)
      const weight = block.role === 'fact' || block.role === 'name' ? 600 : 400
      return `<div class="b" style="${position}display:flex;align-items:${block.role === 'body' || block.role === 'recipient' || block.role === 'details' ? 'flex-start' : 'center'};${align}${block.role === 'recipient' || block.role === 'details' ? 'white-space:pre-line;' : ''}${block.align === 'center' ? 'justify-content:center;' : block.align === 'right' ? 'justify-content:flex-end;' : ''}font-family:${body};font-weight:${weight};line-height:1.35;font-size:${px(block.size ?? 0.035)};color:${colour};">${esc(text)}</div>`
    }
    case 'heading':
      return `<div class="b" style="${position}display:flex;align-items:center;${block.align === 'center' ? 'justify-content:center;text-align:center;' : ''}font-family:${head};font-weight:600;line-height:1.1;font-size:${px(block.size ?? 0.03)};color:${readableOn(p, ground)};">${esc(input.type === 'quote' ? w.quote : w.report)}</div>`
    case 'table': {
      const colour = readableOn(p, p.paper)
      const row = (cells: string[], style: string) => `<tr>${cells.map((cell, i) => `<td style="padding:.5em .6em;text-align:${i ? 'right' : 'left'};${style}">${esc(cell)}</td>`).join('')}</tr>`
      const [names, ...rows] = input.type === 'quote' ? w.prices : w.figures
      const totals = input.type === 'quote' ? w.totals.map(([name, sum], i, all) => row([name, '', '', sum], i === all.length - 1 ? `font-weight:600;border-top:2px solid ${p.primary};` : '')).join('') : ''
      return `<div class="b" style="${position}font-family:${body};line-height:1.35;font-size:${px(block.size ?? 0.0125)};color:${colour};"><table style="width:100%;border-collapse:collapse;">${row(names!, `background:${p.primary};color:${readableOn(p, p.primary)};font-weight:600;`)}${rows.map(r => row(r, `border-bottom:1px solid ${p.ink};`)).join('')}${totals}</table>${input.type === 'report' ? `<p style="margin:.6em 0 0;">${esc(w.caption)}</p>` : ''}</div>`
    }
    case 'terms': case 'section': {
      const colour = readableOn(p, ground)
      const strong = contrastRatio(p.primary, ground) >= 4.5 ? p.primary : colour
      const title = (text: string, size: number) => `<p style="margin:0 0 .5em;font-family:${head};font-weight:600;font-size:${size}em;color:${strong};">${esc(text)}</p>`
      const text = `<p style="margin:0 0 1em;">${esc(w.body)}</p>`
      const inside = block.role === 'terms'
        ? `<p style="margin:0 0 2em;">${esc(w.terms)}</p><p style="margin:0;">${esc(w.agreed)}</p>`
        : `${title(w.chapter, 1.6)}${text}${title(w.paragraph, 1.25)}${text}<ul style="margin:0 0 1em;padding-left:1.4em;">${w.points.map(x => `<li>${esc(x)}</li>`).join('')}</ul><p style="margin:0;padding-left:1em;border-left:3px solid ${p.primary};font-size:1.15em;">${esc(w.callout)}</p>`
      return `<div class="b" style="${position}font-family:${body};line-height:1.45;font-size:${px(block.size ?? 0.0125)};color:${colour};">${inside}</div>`
    }
    case 'letter': {
      const colour = readableOn(p, ground)
      const line = (text: string, extra = '') => `<p style="margin:0 0 1em;${extra}">${text}</p>`
      return `<div class="b" style="${position}font-family:${body};line-height:1.45;font-size:${px(block.size ?? 0.0125)};color:${colour};">${line(esc(w.date), 'margin-bottom:2em;')}<p style="margin:0 0 .8em;font-family:${head};font-weight:600;font-size:1.4em;color:${contrastRatio(p.primary, ground) >= 4.5 ? p.primary : colour};">${esc(w.subject)}</p>${line(esc(w.salutation))}${line(esc(w.body))}${line(esc(w.body))}${line(esc(w.closing), 'margin:2em 0 4em;')}${line(`${esc(w.name)}<br>${esc(w.job)}`)}</div>`
    }
    case 'cta':
      return `<div class="b" style="${position}display:flex;align-items:center;justify-content:center;background:${ground};color:${readableOn(p, ground)};font-family:${body};font-weight:600;font-size:${px(block.size ?? 0.035)};">${esc(w.cta)}</div>`
    case 'image':
      return `<div class="b" style="${position}display:flex;align-items:center;justify-content:center;border:2px dashed ${readableOn(p, ground)};box-sizing:border-box;color:${readableOn(p, ground)};font-family:${body};font-size:${px(0.03)};">${esc(w.photo)}</div>`
    case 'field': case 'rule':
      return `<div class="b" style="${position}background:${fillHex(p, block.fill ?? 'primary')};"></div>`
  }
}

const baseStyle = (p: Palette, fonts: string, body: string) => `${fonts}
html,body{margin:0}body{background:${p.paper};color:${p.ink}}
.sect{position:relative;overflow:hidden;background:${p.paper};margin:0 auto 24px}
.b{box-sizing:border-box}.b svg{width:100%;height:100%;display:block}
.example{position:absolute;right:12px;top:10px;padding:2px 8px;background:${p.paper};color:${p.ink};font-family:${body};font-size:14px;z-index:2}
@media print{body{background:${p.paper}}.sect{margin:0;page-break-after:always}}`

export function buildTemplate(input: BuildInput): string {
  const f = facts(input.doc)
  const lang = langOf(f.language)
  const w = WORDS[lang]
  const p = paletteOf(f.colours)
  if (input.type === 'email-signature') return buildSignature(input, p)
  const index = { fact: 0 }
  const sections = input.layout.sections.map(section => `<section class="sect" id="${esc(section.id)}" aria-label="${esc(w.sections[section.id] ?? section.id)}" style="width:${section.width}px;height:${section.height}px"><span class="example">${esc(w.example)}</span>${section.blocks.map(block => blockHtml(block, section, input, p, index)).join('')}</section>`).join('\n')
  return `<!DOCTYPE html>
<html lang="${esc(f.language || 'en')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(f.name)} · ${esc(w.types[input.type])} · ${esc(w.example)}</title>
<style>
${baseStyle(p, input.fontsCss, stackFor(f.fonts, /body|text/i, 'system-ui, sans-serif'))}
</style>
</head>
<body>
${sections}
</body>
</html>
`
}

// An email signature is a table with inline styles: no SVG, no web font, no background image, and readable with images off.
function buildSignature(input: BuildInput, p: Palette): string {
  const f = facts(input.doc)
  const w = WORDS[langOf(f.language)]
  const head = stackFor(f.fonts, /head|display|title/i, 'Georgia, serif')
  const body = stackFor(f.fonts, /body|text/i, 'Arial, sans-serif')
  // A link colour is used only when it reads on white, the reader's background, whatever background the brand has.
  const link = contrastRatio(p.primary, '#FFFFFF') >= 4.5 ? p.primary : p.ink
  // The logo as a PNG inside the file: a mail program shows no SVG. The name is its text, for a reader with images off.
  const logo = input.mark && logoReads(p, '#FFFFFF') ? input.mark : undefined
  const size = logo ? fit(logo, { x: 0, y: 0, w: 150, h: 48 }) : undefined
  const mark = logo && size
    ? `<img src="data:image/png;base64,${logo.png.toString('base64')}" width="${size.w}" height="${size.h}" alt="${esc(f.name)}" style="display:block;border:0;font-family:${head};font-size:22px;font-weight:600;color:${link};">`
    : `<span style="font-family:${head};font-size:22px;font-weight:600;color:${link};">${esc(f.name)}</span>`
  const name = `<div style="font-family:${head};font-size:18px;font-weight:600;color:${p.ink};">${esc(w.name)}</div>`
  const job = `<div style="font-family:${body};font-size:14px;color:${p.ink};">${esc(w.job)}</div>`
  const contact = `<div style="font-family:${body};font-size:14px;line-height:1.5;color:${p.ink};">${esc(w.contact.split(' · ')[0]!)}<br>${esc(w.contact.split(' · ')[1]!)}</div>`
  const stacked = `<tr><td style="padding:0 0 10px 0;">${mark}</td></tr><tr><td style="padding:0 0 2px 0;">${name}</td></tr><tr><td style="padding:0 0 10px 0;">${job}</td></tr><tr><td style="padding:10px 0 0 0;border-top:2px solid ${link};">${contact}</td></tr>`
  const side = `<tr><td style="padding:0 16px 0 0;vertical-align:top;border-right:2px solid ${link};">${mark}</td><td style="padding:0 0 0 16px;vertical-align:top;">${name}${job}<div style="height:10px;line-height:10px;">&nbsp;</div>${contact}</td></tr>`
  return `<!DOCTYPE html>
<html lang="${esc(f.language || 'en')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(f.name)} · ${esc(w.types['email-signature'])} · ${esc(w.example)}</title>
</head>
<body style="margin:16px;color:${p.ink};">
<p style="font-family:${body};font-size:12px;color:${p.ink};margin:0 0 16px 0;">${esc(w.example)}</p>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="max-width:500px;">${input.layout.id === 'B' ? side : stacked}</table>
</body>
</html>
`
}

// The lo-fi mockup of one section: grey blocks with their labels, in the language of the brand book. Structure only.
export function mockupSvg(section: Section, lang: 'en' | 'nl' | 'fr'): string {
  const w = WORDS[lang]
  const W = section.width
  const H = section.height
  const unit = Math.min(W, H)
  const blocks = section.blocks.map((block) => {
    const x = block.x * W
    const y = block.y * H
    const bw = Math.max(block.w * W, 2)
    const bh = Math.max(block.h * H, 2)
    const label = w.roles[block.role]
    const size = Math.max(Math.min(bh * 0.45, unit * 0.045), 9)
    const tall = bh >= size * 1.2 && bw >= label.length * size * 0.5
    const fill = block.kind === 'logo' ? '#B8B8B8' : block.kind === 'image' ? '#E4E4E4' : block.kind === 'line' || block.role === 'field' ? '#9A9A9A' : block.kind === 'box' ? '#CFCFCF' : '#EFEFEF'
    return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" fill="${fill}" stroke="#7A7A7A" stroke-width="${Math.max(unit / 600, 1)}"${block.kind === 'image' ? ' stroke-dasharray="6 4"' : ''}/>${tall ? `<text x="${(x + bw / 2).toFixed(1)}" y="${(y + bh / 2 + size * 0.35).toFixed(1)}" font-family="system-ui, sans-serif" font-size="${size.toFixed(1)}" text-anchor="middle" fill="#333333">${esc(label)}</text>` : ''}`
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(w.sections[section.id] ?? section.id)}"><rect width="${W}" height="${H}" fill="#FFFFFF" stroke="#333333" stroke-width="${Math.max(unit / 400, 1.5)}"/>${blocks}</svg>`
}

export interface Choice { type: TypeId, layout: string, note: string }

// `templates.md`: what was chosen, with the blocks of each chosen layout: the record a rebuild reads.
export function recordOf(doc: Doc, choices: Choice[]): string {
  const f = facts(doc)
  const w = WORDS[langOf(f.language)]
  const out = ['# Templates', '', 'Written by Blazonry from the choices on the templates page. Change them there; this file is made again.', '']
  for (const c of choices) {
    const type = CATALOGUE[c.type]
    const layout = type.layouts.find(l => l.id === c.layout)!
    out.push(`## ${c.type}`, `- Format: ${[type.format, ...type.office ?? []].join(', ')}`, `- Size: ${type.size}`, `- Mockup: ${layout.sections.map(x => `mockups/${c.type}-${c.layout}-${x.id}.svg`).join(', ')}, variant ${c.layout} (${w.layouts[`${c.type}-${c.layout}`]})`, `- Brand version: ${f.version}${f.status === 'approved' ? '' : ' (draft)'}`, `- Notes: ${c.note.replace(/\s+/g, ' ').trim() || 'none'}`, '')
    for (const section of layout.sections) {
      out.push(`### ${section.id}`, '| kind | label | x | y | w | h |', '|---|---|---|---|---|---|', ...section.blocks.map(b => `| ${b.kind} | ${b.role} | ${b.x} | ${b.y} | ${b.w} | ${b.h} |`), '')
    }
  }
  return `${out.join('\n')}\n`
}

import { contrastRatio, shownRatio } from '../../app/utils/contrast'
import { decisionsOf, facts } from '../interview/brand'
import type { Doc } from '../interview/brand'
import type { Assets } from './project-icons'
import { specimenRow } from './project-icons'
import { ownRow } from './project-own-icons'
import { BASE_CSS, colonIn, esc, fontLines, fontStack, langOf, sectionNameIn, theme, wordmarkOf } from './render'
import type { EmbeddedFonts } from './render'
import { GUIDE } from './guide-labels'
import { fill } from './labels'

// The style guide: one self-contained HTML file for the people who apply the brand every day. It follows
// `references/guide.md` of the branding plugin and is made only from an approved brand book; tests/unit/guide.test.ts runs
// the plugin's checker (`check-showcase.mjs --guide`) over what this makes. Decisions are never paraphrased.

export class NotApproved extends Error {
  constructor(readonly drafts: number[]) {
    super('The style guide is made only from an approved brand book.')
  }
}

const IDS = ['essence', 'voice', 'logo', 'colour', 'type', 'imagery', 'applications', 'checklist', 'governance'] as const

const GUIDE_CSS = `
.layout{display:grid;grid-template-columns:15rem 1fr;min-height:100vh}
.side{position:sticky;top:0;align-self:start;height:100vh;overflow:auto;padding:2rem 1.2rem;border-right:1px solid var(--line)}
.side .who{font-family:var(--head);font-weight:600;font-size:1.15rem;margin:0 0 1rem}
.side ol{list-style:none;margin:0;padding:0}.side li{margin:0}
.side a{display:block;padding:.35rem .6rem;border-left:3px solid transparent;color:var(--ink);text-decoration:none}
.side a[aria-current=true]{border-left-color:var(--accent);font-weight:600}
.content{padding:3rem clamp(1.2rem,5vw,4.5rem) 6rem;max-width:62rem}
.part{padding:2.5rem 0;border-bottom:1px solid var(--line)}
.part h2{margin-bottom:1.2rem}.part h3{margin:1.6rem 0 .6rem}
.chip{display:inline-block;border:1.5px solid var(--ink);border-radius:999px;padding:.15rem .85rem;font-size:.85rem}
.dl{list-style:none;margin:0 0 1rem;padding:0}.dl li{display:grid;grid-template-columns:3rem 1fr;gap:.4rem;margin-bottom:.8rem}
.dl .d{font-size:.8rem;font-weight:600;color:var(--accent);padding-top:.25rem}
.swatches{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:.8rem;margin:1rem 0 1.6rem}
.sw{border:1px solid var(--line);border-radius:4px;overflow:hidden}.sw .chipcol{height:4.5rem;border-bottom:1px solid var(--line)}
.sw .info{padding:.6rem .7rem;font-size:.85rem;line-height:1.4}.sw b{display:block;font-size:.95rem}
.sw button{margin-top:.4rem;background:transparent;color:var(--ink);border:1.5px solid var(--ink);border-radius:3px;padding:.25rem .6rem;font:600 .8rem var(--body);cursor:pointer}
.spec{background:var(--panel);border:1px solid var(--line);border-radius:4px;padding:1.2rem;margin:1rem 0}.spec .a{font-size:2rem;line-height:1.15}
.checks{list-style:none;margin:1rem 0 0;padding:0}.checks li{padding:.6rem 0;border-bottom:1px solid var(--line)}
.checks label{display:flex;gap:.7rem;align-items:flex-start}.checks input{margin-top:.35rem}
.checks .small{display:block;margin-left:1.7rem}
.frame{border:1.5px dashed var(--quiet);aspect-ratio:3/2;max-width:24rem;display:grid;place-items:center;color:var(--quiet);font-size:.85rem;padding:.5rem;text-align:center}
@media (max-width:860px){.layout{grid-template-columns:1fr}.side{position:sticky;height:auto;padding:.6rem 1rem;border-right:0;border-bottom:1px solid var(--line);z-index:5;background:var(--paper)}.side .who{display:none}.side ol{display:flex;gap:.2rem;overflow-x:auto}.side a{white-space:nowrap;border-left:0;border-bottom:3px solid transparent}.side a[aria-current=true]{border-bottom-color:var(--accent)}}
@media print{.side{display:none}.layout{display:block}.part{break-inside:avoid-page}}`

const SCRIPT = `(function(){
var links=Array.prototype.slice.call(document.querySelectorAll(".side a")),parts=links.map(function(a){return document.getElementById(a.getAttribute("href").slice(1))});
function place(){var at=0;parts.forEach(function(p,i){if(p.getBoundingClientRect().top<=window.innerHeight/3)at=i});links.forEach(function(a,i){a.setAttribute("aria-current",String(i===at))})}
window.addEventListener("scroll",place,{passive:true});window.addEventListener("resize",place);place();
Array.prototype.forEach.call(document.querySelectorAll("button[data-copy]"),function(b){b.addEventListener("click",function(){
var done=function(){var t=b.textContent;b.textContent=b.getAttribute("data-done");setTimeout(function(){b.textContent=t},1500)};
if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(b.getAttribute("data-copy")).then(done,done)}else done()})});
})();`

export function renderGuide(doc: Doc, fonts: EmbeddedFonts = { css: '', notes: [] }, assets: Assets = {}): string {
  const f = facts(doc)
  const decisions = decisionsOf(doc).filter(d => d.section !== 'Changes')
  const drafts = decisions.filter(d => d.status !== 'approved').map(d => d.n)
  if (f.status !== 'approved' || drafts.length) throw new NotApproved(drafts)
  const lang = langOf(f.language)
  const g = GUIDE[lang]
  const colours = theme(f.colours)
  const under = (...headings: string[]) => decisions.filter(d => headings.includes(d.section))
  const list = (heading: string) => {
    const items = under(heading)
    return `<h3>${esc(sectionNameIn(lang, heading))}</h3><ul class="dl">${items.length ? items.map(d => `<li><span class="d">D${d.n}</span><span>${esc(d.text)}</span></li>`).join('') : `<li><span></span><span class="small">${esc(g.noDecision)}</span></li>`}</ul>`
  }
  const part = (id: typeof IDS[number], body: string) => `<section class="part" id="${id}" aria-labelledby="h-${id}"><h2 id="h-${id}">${esc(g.ids[id])}</h2>${body}</section>`

  const rgb = (hex: string) => [1, 3, 5].map(i => Number.parseInt(hex.slice(i, i + 2), 16)).join(', ')
  const pairs: { a: string, b: string, ratio: number }[] = []
  for (const [i, a] of f.colours.entries()) for (const b of f.colours.slice(i + 1)) pairs.push({ a: a.role, b: b.role, ratio: contrastRatio(a.hex, b.hex) })
  pairs.sort((x, y) => y.ratio - x.ratio)
  const grade = (ratio: number) => ratio >= 4.5 ? g.any : ratio >= 3 ? g.large : g.never
  const swatches = f.colours.map(c => `<div class="sw"><div class="chipcol" style="background:${c.hex}"></div><div class="info"><b>${esc(c.name)}</b>${esc(c.role)}<br>${c.hex} · ${esc(g.rgb)} ${rgb(c.hex)}<br><button type="button" data-copy="${c.hex}" data-done="${esc(g.copied)}" aria-label="${esc(`${g.copy}${colonIn(lang)} ${c.name} ${c.hex}`)}">${esc(g.copy)}</button></div></div>`).join('')
  const table = pairs.length
    ? `<table><caption class="small">${esc(g.contrast)}</caption><thead><tr><th>${esc(g.pair)}</th><th>${esc(g.ratio)}</th><th>${esc(g.grade)}</th></tr></thead><tbody>${pairs.map(p => `<tr><td>${esc(p.a)} / ${esc(p.b)}</td><td>${shownRatio(p.ratio)}</td><td>${esc(grade(p.ratio))}</td></tr>`).join('')}</tbody></table>`
    : ''
  const specimens = f.fonts.map(x => `<div class="spec"><p class="small" style="margin:0">${esc(x.role)} · ${esc(x.family)} · ${esc(g.licence)}${colonIn(lang)} ${esc(x.licence)}</p><span class="a" style="font-family:${esc(fontStack([x], /./, 'system-ui, sans-serif'))}">${esc(g.specimen)}</span></div>`).join('')
  const icon = f.icons.find(i => i.source !== 'custom') ?? f.icons[0]
  const library = icon && icon.source !== 'custom'
  const icons = icon
    ? `<h3>${esc(g.iconsTitle)}</h3>${assets.icons && library ? specimenRow(assets.icons, icon.set) : ''}${assets.own ? ownRow(assets.own, assets.own.set) : ''}<p>${esc(icon.set)}. ${icon.size ? esc(fill(g.iconGrid, { size: icon.size })) : ''} ${icon.stroke ? esc(fill(g.iconStroke, { stroke: icon.stroke })) : ''}</p><p>${esc(g.iconNever)}</p>${library ? `<p class="small">${esc(fill(g.iconLine, { set: icon.set, licence: assets.icons?.spdx ?? icon.licence, source: icon.source }))}</p>` : ''}${assets.own ? `<p class="small">${esc(assets.own.set)}. ${esc(g.ownIcons)}</p>` : ''}`
    : ''
  const checks = decisions.map(d => `<li data-decision="D${d.n}"><label><input type="checkbox"><span>${esc((g.q as Record<string, string>)[d.section]!.replace('{d}', `D${d.n}`))}</span></label><span class="small">D${d.n} · ${esc(d.text)}</span></li>`).join('')
  const changes = doc.sections.find(s => s.heading === 'Changes')?.lines.flatMap(l => ('x' in l && l.x.startsWith('- v') ? [l.x.replace(/^- /, '')] : [])) ?? []

  const body = [
    part('essence', `<p><span class="chip">${esc(fill(g.approved, { version: f.version }))}</span></p><h1 style="margin:1rem 0">${esc(f.name)}</h1>${['Purpose', 'Audience', 'Positioning', 'Core message'].map(list).join('')}`),
    part('voice', `${['Personality and tone', 'Rules'].map(list).join('')}<p class="small">${esc(g.voiceExamples)}</p>`),
    part('logo', `${['Naming', 'Logo'].map(list).join('')}${f.logo.length ? wordmarkOf(f, lang, assets.logo) : `<p class="small">${esc(g.noLogo)}</p>`}`),
    part('colour', `${list('Colour')}<div class="swatches" aria-label="${esc(g.swatches)}">${swatches}</div>${table}`),
    part('type', `${list('Type')}${specimens}${fontLines(f.fonts.map(x => x.family), fonts, lang)}`),
    part('imagery', `${list('Imagery')}<div class="frame">${esc(g.frame)}</div>${icons}`),
    part('applications', assets.templates?.length ? `<p>${esc(g.templatesIntro)}</p><ul class="dl">${assets.templates.map(t => `<li><span class="d">${esc(t.format)}</span><span><a href="templates/${esc(t.file)}">${esc(t.label)}</a></span></li>`).join('')}</ul>` : `<p>${esc(g.noTemplates)}</p>`),
    part('checklist', `<p>${esc(g.checkIntro)}</p><ul class="checks">${checks}</ul>`),
    part('governance', `<p>${esc(fill(g.govern, { version: f.version }))}</p><p><span class="chip">${esc(fill(g.approved, { version: f.version }))}</span></p><h3>${esc(g.changes)}</h3>${changes.length ? `<ul>${changes.map(c => `<li>${esc(c)}</li>`).join('')}</ul>` : `<p class="small">${esc(g.noChanges)}</p>`}`)
  ]
  const vars = `--paper:${colours.paper};--ink:${colours.ink};--accent:${colours.accent};--quiet:${colours.quiet};--line:${colours.line};--panel:${colours.panel};--head:${fontStack(f.fonts, /head|display|title/i, 'Georgia, "Times New Roman", serif')};--body:${fontStack(f.fonts, /body|text|copy/i, 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif')}`
  const title = fill(g.title, { name: f.name, version: f.version })
  return `<!DOCTYPE html>
<html lang="${esc(f.language)}" data-brand-version="${f.version}" data-brand-status="approved">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
${fonts.css}
:root{${vars}}
${BASE_CSS}
${GUIDE_CSS}
</style>
</head>
<body>
<a class="skip" href="#essence">${esc(g.skip)}</a>
<div class="layout">
<nav class="side" aria-label="${esc(g.nav)}"><p class="who">${esc(f.name)}</p><ol>${IDS.map(id => `<li><a href="#${id}">${esc(g.ids[id])}</a></li>`).join('')}</ol></nav>
<main class="content">
${body.join('\n')}
</main>
</div>
<script>${SCRIPT}</script>
</body>
</html>
`
}

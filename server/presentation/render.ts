import { typeset } from '../interview/typeset'
import { contrastRatio, shownRatio } from '../../app/utils/contrast'
import { decisionsOf, facts } from '../interview/brand'
import type { Doc } from '../interview/brand'
import { inlineLogo } from '../drawing/logo'
import { specimenRow } from './project-icons'
import { ownRow } from './project-own-icons'
import type { Assets } from './project-icons'
import en from '../../i18n/locales/en.json'
import nl from '../../i18n/locales/nl.json'
import fr from '../../i18n/locales/fr.json'
import { layerScript, layerStyle } from './review-layer.generated'
import type { FontNote } from './fonts'
import { WORDS, fill, layerLabelsFor } from './labels'
import type { Lang } from './labels'

// The presentation: one self-contained HTML file that shows the brand book to its owners, to judge and approve. It
// follows `references/presentation.md` of the branding plugin, and tests/unit/presentation.test.ts runs the plugin's own
// checker over what this makes. A decision appears word for word, each in its own <span data-d="D<n>">, and nowhere else.
// Everything the page adds around the decisions says "example" or states a measured fact.

const START = '<!-- branding-feedback:start -->'
const END = '<!-- branding-feedback:end -->'
const SECTION_NAMES = { en: en.sections, nl: nl.sections, fr: fr.sections } as const
const SECTION_KEYS: Record<string, keyof typeof en.sections> = { 'Personality and tone': 'personality', 'Core message': 'core' }

export interface EmbeddedFonts { css: string, notes: FontNote[] }

export const esc = (text: string) => typeset(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
export const key = (heading: string) => SECTION_KEYS[heading] ?? heading.toLowerCase() as keyof typeof en.sections

// A colon after a label: French puts a space before it that does not break.
export const colonIn = (lang: Lang) => ({ en, nl, fr })[lang].colon
export const sectionNameIn = (lang: Lang, heading: string) => SECTION_NAMES[lang][key(heading)] ?? heading

export const langOf = (language: string): Lang => {
  const short = language.toLowerCase().split('-')[0]
  return short === 'nl' || short === 'fr' ? short : 'en'
}

const rgb = (hex: string) => [1, 3, 5].map(i => Number.parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]
const toHex = (c: number[]) => `#${c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase()}`
const mix = (a: string, b: string, share: number) => toHex(rgb(a).map((v, i) => v * (1 - share) + rgb(b)[i]! * share))

// Colours of the page: the brand's own, kept to what the brand can read. Text and background come from the roles that
// say so; an accent is used only when it reaches 4.5:1 on the background, and the quiet text only when it does too.
export function theme(colours: { role: string, hex: string }[]) {
  const by = (pattern: RegExp) => colours.find(c => pattern.test(c.role))?.hex
  const paper = by(/background|paper|surface/i) ?? '#FFFFFF'
  const ink = by(/text|ink|foreground/i) ?? (contrastRatio('#111111', paper) >= contrastRatio('#FFFFFF', paper) ? '#111111' : '#FFFFFF')
  const accentCandidate = by(/primary|accent|brand/i)
  const accent = accentCandidate && contrastRatio(accentCandidate, paper) >= 4.5 ? accentCandidate : ink
  const quietCandidate = mix(ink, paper, 0.28)
  const quiet = contrastRatio(quietCandidate, paper) >= 4.5 ? quietCandidate : ink
  return { paper, ink, accent, quiet, line: mix(paper, ink, 0.22), panel: mix(paper, ink, 0.05) }
}

export function fontStack(fonts: { role: string, family: string, fallback?: string }[], roles: RegExp, fallback: string) {
  const font = fonts.find(f => roles.test(f.role))
  if (!font) return fallback
  const generic = font.fallback && /^(serif|sans-serif|monospace|cursive|system-ui)$/.test(font.fallback) ? font.fallback : ''
  return `"${font.family.replace(/["\\]/g, '')}"${generic ? `, ${generic}` : ''}, ${fallback}`
}

export const range = (numbers: number[], to: string) => {
  const runs: string[] = []
  for (let i = 0; i < numbers.length;) {
    let j = i
    while (numbers[j + 1] === numbers[j]! + 1) j++
    runs.push(j - i >= 1 ? `D${numbers[i]} ${to} D${numbers[j]}` : `D${numbers[i]}`)
    i = j + 1
  }
  return runs.join(', ')
}

// The logo of a book that lists one. With the logo file (checked and cleaned, see drawing/logo.ts) it is that file, placed
// inline so the fonts of the page reach it; without one it is the name in the heading font.
export function wordmarkOf(f: { name: string, logoStatus?: string }, lang: Lang, logo?: string): string {
  const w = WORDS[lang]
  const status = esc(f.logoStatus ?? 'concept')
  if (logo) return `<div data-logo-status="${status}">${inlineLogo(logo)}${f.logoStatus === 'concept' ? `<p class="small">${esc(w.logoConcept)}.</p>` : ''}</div>`
  const width = Math.max(240, f.name.length * 34 + 40)
  return `<div data-logo-status="${status}"><svg class="logo" viewBox="0 0 ${width} 80" role="img" aria-label="${esc(f.name)}"><symbol id="logo" viewBox="0 0 ${width} 80"><text x="0" y="56" font-family="var(--head)" font-size="52" font-weight="600" fill="currentColor" textLength="${width - 20}" lengthAdjust="spacingAndGlyphs">${esc(f.name)}</text></symbol><use href="#logo" width="${width}" height="80"/></svg><p class="small">${esc(w.logoNote)}${f.logoStatus === 'concept' ? ` ${esc(w.logoConcept)}.` : ''}</p></div>`
}

// One line about the fonts of a file: which ones travel inside it, and which ones the reader's device must have.
export function fontLines(families: string[], fonts: EmbeddedFonts, lang: Lang): string {
  const w = WORDS[lang]
  const done = new Set(fonts.notes.filter(n => n.embedded).map(n => n.family))
  const inside = families.filter(x => done.has(x))
  const outside = families.filter(x => !done.has(x))
  return [
    inside.length ? `<p class="small">${esc(fill(w.embedded, { families: inside.join(', ') }))}</p>` : '',
    outside.length ? `<p class="small">${esc(fill(w.notEmbedded, { families: outside.join(', ') }))}</p>` : ''
  ].join('')
}

export const BASE_CSS = `*{box-sizing:border-box}
html{scroll-snap-type:y proximity;scroll-behavior:smooth;background:var(--paper)}
body{margin:0;color:var(--ink);background:var(--paper);font:400 17px/1.6 var(--body);-webkit-font-smoothing:antialiased}
h1,h2,h3{font-family:var(--head);font-weight:600;line-height:1.1;margin:0}
h1{font-size:clamp(2.6rem,6.4vw,5rem)}h2{font-size:clamp(1.8rem,3.4vw,2.8rem)}h3{font-size:1.3rem;line-height:1.25}
p{margin:0 0 .9em;max-width:66ch}
a{color:var(--accent)}
:focus-visible{outline:3px solid var(--accent);outline-offset:3px}
.skip{position:absolute;left:-999px;top:0;background:var(--paper);padding:.6rem 1rem;z-index:20}
.skip:focus{left:1rem;top:1rem}
.chrome{position:fixed;inset:0 0 auto 0;z-index:10;background:var(--paper);display:flex;justify-content:space-between;align-items:center;padding:.85rem clamp(1.2rem,4vw,3.5rem);font-size:.85rem;border-bottom:1px solid var(--line)}
.chrome .who{font-family:var(--head);font-weight:600}
.chrome .count{font-variant-numeric:tabular-nums;color:var(--quiet)}
.bar{position:fixed;left:0;top:0;height:3px;width:100%;background:var(--accent);transform-origin:0 50%;transform:scaleX(0);z-index:11}
.slide{min-height:100svh;scroll-snap-align:start;display:flex;flex-direction:column;justify-content:center;padding:6rem max(clamp(1.2rem,6vw,6rem),calc((100% - 1180px)/2)) 6rem;border-bottom:1px solid var(--line)}
.num{font-family:var(--head);font-size:.95rem;letter-spacing:.12em;text-transform:uppercase;color:var(--accent);margin-bottom:1rem}
.lead{font-size:1.15rem;color:var(--quiet);max-width:54ch;margin-top:1.1rem}
.small{font-size:.85rem;color:var(--quiet)}
.ask{margin-top:2rem;padding-top:1rem;border-top:2px solid var(--ink);display:flex;gap:1rem;align-items:baseline;flex-wrap:wrap;font-size:.95rem}
.ask b{font-family:var(--head);font-size:1.05rem}
.chips{display:flex;gap:.6rem;flex-wrap:wrap;margin-top:.4rem}
.chip{border:1.5px solid var(--ink);border-radius:999px;padding:.15rem .85rem;font-size:.85rem}
.icons{display:flex;flex-wrap:wrap;gap:.9rem;margin:.8rem 0}.icon{width:24px;height:24px;color:var(--ink,currentColor)}
.logo{display:block;max-width:min(560px,82vw);max-height:7rem;height:auto;margin:2rem 0 .6rem;width:100%}
.cols{display:grid;grid-template-columns:repeat(3,1fr);gap:clamp(1.2rem,3vw,3rem);margin-top:2rem}
.col h3{border-bottom:2px solid var(--ink);padding-bottom:.5rem;margin-bottom:1rem}
.dl{list-style:none;margin:0;padding:0}
.dl li{display:grid;grid-template-columns:2.6rem 1fr;gap:.4rem;margin-bottom:.9rem}
.dl .d{font-size:.8rem;font-weight:600;color:var(--accent);padding-top:.25rem;letter-spacing:.04em}
.dl .none{display:block;color:var(--quiet);grid-template-columns:1fr}
.core{font-family:var(--head);font-size:clamp(1.8rem,3.4vw,2.8rem);font-weight:600;line-height:1.15;max-width:24ch;margin:0 0 1.2rem}
.panel{background:var(--panel);border:1px solid var(--line);border-radius:4px;padding:1.2rem}
.swatches{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:.6rem;margin:1.4rem 0}
.sw{border-radius:4px;padding:3rem .7rem .6rem;font-size:.8rem;line-height:1.3;border:1px solid var(--line)}
.sw b{display:block;font-size:.9rem}
table{border-collapse:collapse;width:100%;font-size:.88rem;font-variant-numeric:tabular-nums}
th,td{text-align:left;padding:.35rem .5rem;border-bottom:1px solid var(--line);vertical-align:top}
th{font-weight:600;font-size:.76rem;letter-spacing:.06em;text-transform:uppercase;color:var(--quiet)}
.look{display:grid;grid-template-columns:1.1fr 1fr;gap:clamp(1.5rem,4vw,4rem);align-items:start;margin-top:1rem}
.spec{margin-top:1rem}.spec .a{font-size:2rem;line-height:1.15}
.sign{list-style:none;margin:1.4rem 0 0;padding:0;font-size:.92rem}
.sign li{display:grid;grid-template-columns:2.6rem 9rem 1fr 6rem;gap:.8rem;padding:.5rem 0;border-bottom:1px solid var(--line);align-items:baseline}
.sign .d{font-weight:600;color:var(--accent)}.sign .sec{color:var(--quiet);font-size:.8rem}
.sign .st{font-size:.75rem;letter-spacing:.08em;text-transform:uppercase;text-align:center;border:1px solid var(--ink);border-radius:999px;padding:0 .5rem}
.how{margin-top:1.4rem;background:var(--ink);color:var(--paper);border-radius:4px;padding:1.1rem 1.4rem;max-width:66ch}.how p{margin:0}
.nav{position:fixed;right:clamp(.6rem,4vw,3.5rem);bottom:.8rem;z-index:10;display:flex;gap:.5rem;padding:.4rem;border-radius:4px;background:var(--paper)}
.nav .short{display:none}
.nav button{background:transparent;color:var(--ink);border:1.5px solid var(--ink);border-radius:3px;padding:.5rem .9rem;font:600 .95rem var(--body);cursor:pointer}
@media (max-width:860px){.cols,.look{grid-template-columns:1fr}.sign li{display:flex;flex-wrap:wrap;gap:.2rem .8rem}.sign li [data-d],.sign .brf-wrap{flex:1 1 100%;min-width:0}.slide{padding-top:5rem}}
@media (max-width:520px){.nav .long{display:none}.nav .short{display:inline}}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
@page{size:A4 landscape;margin:0}
@media print{html{scroll-snap-type:none}.chrome,.bar,.nav,.skip{display:none}.slide{min-height:0;height:100vh;break-after:page;padding-top:2.5rem;padding-bottom:2.5rem}body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}`

const SCRIPT = `(function(){
var slides=Array.prototype.slice.call(document.querySelectorAll(".slide"));
var bar=document.getElementById("bar"),count=document.getElementById("count"),i=0;
function show(n){i=Math.max(0,Math.min(slides.length-1,n));slides[i].scrollIntoView({block:"start"})}
function place(){var mid=window.innerHeight/2,at=0;slides.forEach(function(s,k){if(s.getBoundingClientRect().top<=mid)at=k});i=at;count.textContent=(i+1)+" / "+slides.length;bar.style.transform="scaleX("+(i+1)/slides.length+")"}
window.addEventListener("scroll",place,{passive:true});window.addEventListener("resize",place);place();
document.getElementById("next").addEventListener("click",function(){show(i+1)});
document.getElementById("prev").addEventListener("click",function(){show(i-1)});
document.addEventListener("keydown",function(e){
if(e.metaKey||e.ctrlKey||e.altKey||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)||(e.target.closest&&e.target.closest("dialog"))||(/^(BUTTON|A)$/.test(e.target.tagName)&&(e.key===" "||e.key==="Enter")))return;
var k=e.key;
if(k==="ArrowRight"||k==="ArrowDown"||k==="PageDown"||(k===" "&&!e.shiftKey)){e.preventDefault();show(i+1)}
else if(k==="ArrowLeft"||k==="ArrowUp"||k==="PageUp"||(k===" "&&e.shiftKey)){e.preventDefault();show(i-1)}
else if(k==="Home"){e.preventDefault();show(0)}else if(k==="End"){e.preventDefault();show(slides.length-1)}
});})();`

export function renderPresentation(doc: Doc, fonts: EmbeddedFonts = { css: '', notes: [] }, assets: Assets = {}): string {
  const f = facts(doc)
  const lang = langOf(f.language)
  const w = WORDS[lang]
  const names = SECTION_NAMES[lang]
  const decisions = decisionsOf(doc)
  const anyDraft = decisions.some(d => d.status !== 'approved')
  const status = anyDraft || !decisions.length ? w.draft : fill(w.approved, { version: f.version })
  const colours = theme(f.colours)
  const sectionName = (heading: string) => names[key(heading)] ?? heading
  const under = (heading: string) => decisions.filter(d => d.section === heading)

  const list = (heading: string) => {
    const items = under(heading)
    return `<ul class="dl">${items.length
      ? items.map(d => `<li><span class="d">D${d.n}</span><span data-d="D${d.n}">${esc(d.text)}</span></li>`).join('')
      : `<li class="none">${esc(w.noDecision)}</li>`}</ul>`
  }
  const column = (heading: string) => `<div class="col"><h3>${esc(sectionName(heading))}</h3>${list(heading)}</div>`
  const ask = (...headings: string[]) => {
    const numbers = headings.flatMap(h => under(h).map(d => d.n)).sort((a, b) => a - b)
    return numbers.length ? `<div class="ask"><b>${esc(w.toDecide)}</b><span>${esc(range(numbers, w.to))}</span></div>` : ''
  }
  let n = 1 // the cover is slide 1
  const slide = (id: string, eyebrow: string, title: string, body: string, tail = '') => {
    n++
    return `<section class="slide" id="${id}" aria-labelledby="t${n}"><div class="num">${String(n - 1).padStart(2, '0')} · ${esc(eyebrow)}</div><h2 id="t${n}">${esc(title)}</h2>${body}${tail}</section>`
  }

  // Colour: swatches, then every pair with its measured ratio and what it may be used for.
  const pairs: { a: string, b: string, ratio: number }[] = []
  for (const [i, a] of f.colours.entries()) for (const b of f.colours.slice(i + 1)) pairs.push({ a: a.role, b: b.role, ratio: contrastRatio(a.hex, b.hex) })
  pairs.sort((x, y) => y.ratio - x.ratio)
  const use = (ratio: number) => ratio >= 4.5 ? w.any : ratio >= 3 ? w.large : w.never
  const swatches = f.colours.map((c) => {
    const text = contrastRatio('#000000', c.hex) >= contrastRatio('#FFFFFF', c.hex) ? '#000000' : '#FFFFFF'
    return `<div class="sw" style="background:${c.hex};color:${text}"><b>${esc(c.name)}</b>${esc(c.role)} · ${c.hex}</div>`
  }).join('')
  const table = pairs.length
    ? `<table><caption class="small">${esc(w.contrast)}</caption><thead><tr><th>${esc(w.pair)}</th><th>${esc(w.ratio)}</th><th>${esc(w.allowed)}</th></tr></thead><tbody>${pairs.map(p => `<tr><td>${esc(p.a)} / ${esc(p.b)}</td><td>${shownRatio(p.ratio)}</td><td>${esc(use(p.ratio))}</td></tr>`).join('')}</tbody></table>`
    : ''
  const fontsFacts = f.fonts.length
    ? `<div class="panel spec" aria-label="${esc(w.type)}">${f.fonts.map(x => `<p style="margin:0 0 1rem"><span class="small">${esc(x.role)} · ${esc(x.family)} · ${esc(w.licence)}${colonIn(lang)} ${esc(x.licence)}</span><br><span class="a" style="font-family:${esc(fontStack([x], /./, 'system-ui, sans-serif'))}">${esc(w.specimen)}</span></p>`).join('')}${fontLines(f.fonts.map(x => x.family), fonts, lang)}</div>`
    : ''
  const library = f.icons.find(i => i.source !== 'custom')
  const iconLine = `${assets.icons && library ? specimenRow(assets.icons, library.set) : ''}${assets.own ? ownRow(assets.own, assets.own.set) : ''}${library ? `<p class="small">${esc(fill(w.icons, { set: library.set, licence: assets.icons?.spdx ?? library.licence, source: library.source }))}</p>` : ''}${assets.own ? `<p class="small">${esc(assets.own.set)}. ${esc(w.ownIcons)}</p>` : ''}`

  const hasLogo = f.logo.length > 0
  const wordmark = hasLogo ? wordmarkOf(f, lang, assets.logo) : ''

  const slides = [
    `<section class="slide" id="s1" aria-labelledby="t1"><div class="num">${esc(fill(w.eyebrow, { version: f.version }))}</div><h1 id="t1">${esc(f.name)}</h1>${wordmark}<div class="chips"><span class="chip">${esc(status)}</span><span class="chip">${esc(fill(w.count, { count: decisions.length }))}</span>${hasLogo && f.logoStatus === 'concept' ? `<span class="chip">${esc(w.logoConcept)}</span>` : ''}</div><p class="lead">${esc(w.lead)}</p></section>`,
    slide('s2', w.why, w.whyTitle, `<div class="cols">${['Purpose', 'Audience', 'Positioning'].map(column).join('')}</div>`, ask('Purpose', 'Audience', 'Positioning')),
    slide('s3', w.who3, w.who3Title, `<div class="core">${under('Core message').map(d => `<p><span data-d="D${d.n}">${esc(d.text)}</span></p>`).join('') || `<p class="small">${esc(w.noDecision)}</p>`}</div>`, ask('Core message')),
    slide('s4', w.name, w.nameTitle, `<div class="cols">${['Naming', 'Logo'].map(column).join('')}</div>`, ask('Naming', 'Logo')),
    slide('s5', w.look, w.lookTitle, `<div class="look"><div><div class="swatches" aria-label="${esc(w.colours)}">${swatches}</div>${table}</div><div>${fontsFacts}${iconLine}</div></div><div class="cols">${['Colour', 'Type', 'Imagery'].map(column).join('')}</div>`, ask('Colour', 'Type', 'Imagery')),
    slide('s6', w.sound, w.soundTitle, `<div class="cols" style="grid-template-columns:1fr">${column('Personality and tone')}</div><p class="small">${esc(w.example)}</p>`, ask('Personality and tone')),
    slide('s7', w.use, w.useTitle, `<div class="cols" style="grid-template-columns:1fr">${column('Rules')}</div>`, ask('Rules')),
    slide('s8', w.approval, w.approvalTitle, `<ul class="sign">${decisions.map(d => `<li><span class="d">D${d.n}</span><span class="sec">${esc(sectionName(d.section))}</span><span data-d="D${d.n}">${esc(d.text)}</span><span class="st">${esc(d.status === 'approved' ? w.statusApproved : w.statusDraft)}</span></li>`).join('')}</ul><div class="how"><p>${esc(fill(w.how, { give: layerLabelsFor(lang).give! }))}</p></div>`)
  ]

  const vars = `--paper:${colours.paper};--ink:${colours.ink};--accent:${colours.accent};--quiet:${colours.quiet};--line:${colours.line};--panel:${colours.panel};--head:${fontStack(f.fonts, /head|display|title/i, 'Georgia, "Times New Roman", serif')};--body:${fontStack(f.fonts, /body|text|copy/i, 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif')}`
  const data = { brand: f.name, version: f.version, language: f.language, labels: layerLabelsFor(lang), decisions: decisions.map(d => ({ id: `D${d.n}`, section: d.section, status: d.status, text: d.text })) }
  const layer = [
    START,
    `<style id="brf-style">\n${layerStyle}</style>`,
    `<script type="application/json" id="brf-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`,
    `<script id="brf-script">\n${layerScript}</script>`,
    END
  ].join('\n')

  return `<!DOCTYPE html>
<html lang="${esc(f.language)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fill(w.who, { name: f.name }))} · v${f.version}</title>
<style>
${fonts.css}
:root{${vars}}
${BASE_CSS}
</style>
</head>
<body>
<a class="skip" href="#s8">${esc(w.skip)}</a>
<div class="bar" id="bar"></div>
<div class="chrome"><span class="who">${esc(fill(w.who, { name: f.name }))}</span><span class="count" id="count" aria-live="polite">1 / ${slides.length}</span></div>
<main>
${slides.join('\n')}
</main>
<nav class="nav" aria-label="${esc(w.slides)}"><button type="button" id="prev" aria-label="${esc(w.prev)}"><span class="long">${esc(w.prev)}</span><span class="short" aria-hidden="true">←</span></button><button type="button" id="next" aria-label="${esc(w.next)}"><span class="long">${esc(w.next)}</span><span class="short" aria-hidden="true">→</span></button></nav>
<script>${SCRIPT}</script>
${layer}
</body>
</html>
`
}

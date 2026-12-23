// The sprite and the proof sheet of a custom icon set: `scripts/sprite.mjs` of the branding plugin, working on texts
// instead of a folder (tests/unit/icon-own.test.ts compares the output with the plugin's).

const DRAWING = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin']
const esc = (v: unknown) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

function parts(svg: string) {
  const open = svg.match(/<svg\b([^>]*)>/i)
  if (!open) throw new Error('the file has no <svg> element')
  const attrs: Record<string, string> = {}
  for (const m of open[1]!.matchAll(/([a-zA-Z_:][\w:.-]*)\s*=\s*"([^"]*)"/g)) attrs[m[1]!.toLowerCase()] = m[2]!
  const inner = svg.slice(svg.indexOf(open[0]) + open[0].length, svg.lastIndexOf('</svg>')).trim()
  return { attrs, inner }
}
const drawing = (attrs: Record<string, string>) => DRAWING.filter(k => attrs[k] !== undefined).map(k => ` ${k}="${esc(attrs[k])}"`).join('')

export interface IconFile { name: string, text: string }

export function buildSprite(files: IconFile[]): string {
  const symbols = files.map(({ name, text }) => {
    const { attrs, inner } = parts(text)
    return `  <symbol id="${esc(name.replace(/\.svg$/, ''))}" viewBox="${esc(attrs.viewbox ?? '0 0 24 24')}"${drawing(attrs)}>${inner}</symbol>`
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" style="display:none">\n${symbols.join('\n')}\n</svg>\n`
}

export function buildSheet({ brand, files }: { brand: { name: string, language: string, colours: { role: string, hex: string }[] }, files: IconFile[] }): string {
  const colour = (role: string, fallback: string) => brand.colours.find(c => c.role === role)?.hex ?? fallback
  const bg = colour('background', '#ffffff')
  const fg = colour('text', '#111111')
  const cell = (svgMarkup: string, label: string) => `<figure>${svgMarkup}<figcaption>${esc(label)}</figcaption></figure>`
  const own = files.map(({ name, text }) => {
    const { attrs, inner } = parts(text)
    return { name: name.replace(/\.svg$/, ''), svg: (size: number) => `<svg width="${size}" height="${size}" viewBox="${esc(attrs.viewbox ?? '0 0 24 24')}"${drawing(attrs)} aria-hidden="true">${inner}</svg>` }
  })
  const row = (list: typeof own, bgc: string, fgc: string) => `<div class="row" style="background:${bgc};color:${fgc}">${list.map(i => cell(`${i.svg(24)}${i.svg(64)}`, i.name)).join('')}</div>`
  const section = (title: string, list: typeof own) => (list.length ? `<h2>${esc(title)}</h2>${row(list, bg, fg)}${row(list, fg, bg)}` : '')
  return `<!DOCTYPE html>
<html lang="${esc(brand.language)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(brand.name)} icons: proof sheet</title>
<style>
body { margin: 0; padding: 1.5rem; background: ${bg}; color: ${fg}; font: 16px/1.5 system-ui, sans-serif; }
h1, h2 { margin: 0 0 .75rem; } h2 { margin-top: 2rem; font-size: 1.1rem; }
.row { display: flex; flex-wrap: wrap; gap: 1.25rem; padding: 1rem; border: 1px solid ${fg}; margin-bottom: .75rem; }
figure { margin: 0; display: grid; gap: .4rem; justify-items: center; font-size: 12px; }
figure svg + svg { margin-top: .2rem; }
</style>
</head>
<body>
<h1>${esc(brand.name)} icons</h1>
<p>Proof sheet of the working set: each icon at 24 and 64 px, on the background and on the text colour. A concept until a designer has finished it.</p>
${section('Own icons', own)}


</body>
</html>
`
}

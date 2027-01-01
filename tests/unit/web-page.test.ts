import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { coloursIn, distance } from '../../server/review/colour'
import { parsePage } from '../../server/review/html'
import { markdownOf, measure, reviewPiece, reviewPrompt } from '../../server/review/review'
import type { Piece } from '../../server/review/review'
import { fits, importsOf, styleOf } from '../../server/review/styles'
import type { OnPage } from '../../server/review/styles'
import { MAX_SHEETS, isHome, keptAddress, readWebPage } from '../../server/review/web-page'
import type { WebPage } from '../../server/review/web-page'
import { fullBook } from './book-fixture'

const on = (tags = '', classes = '', ids = ''): OnPage => ({ tags: new Set(['html', 'body', ...tags.split(' ')]), classes: new Set(classes.split(' ')), ids: new Set(ids.split(' ')) })

describe('the colours of a declaration', () => {
  it.each([
    ['#abc', '#AABBCC'], ['#1e3a6d80', '#1E3A6D'], ['rgb(30, 58, 109)', '#1E3A6D'], ['rgb(30 58 109 / 50%)', '#1E3A6D'], ['rgba(100%,0%,0%,.5)', '#FF0000'],
    ['hsl(120, 100%, 25%)', '#008000'], ['hsl(0.5turn 100% 50%)', '#00FFFF'], ['hsl(-120deg 100% 50%)', '#0000FF'], ['oklch(0.628 0.2577 29.23)', '#FF0000'], ['oklch(100% 0 0)', '#FFFFFF'], ['oklab(0 0 0)', '#000000'],
    ['lab(54.29% 80.8 69.89)', '#FF0000'], ['lch(54.29 106.84 40.85)', '#FF0000'], ['lab(100 0 0)', '#FFFFFF'], ['RebeccaPurple', '#663399'], ['1px solid red', '#FF0000'], ['color-mix(in oklab, #1e3a6d 50%, transparent)', '#1E3A6D']
  ])('%s is %s', (value, hex) => expect(coloursIn(value)).toEqual({ hex: [hex], unread: 0 }))

  it.each(['transparent', 'inherit', 'currentColor', 'rgb(0 0 0 / 0)', '#12345600', 'url(data:image/svg+xml;#ff0000)', 'var(--red)', 'none', 'url("red.png")', '0 0 2px'])('%s has none', value => expect(coloursIn(value)).toEqual({ hex: [], unread: 0 }))
  it.each(['hwb(0 0% 0%)', 'color(display-p3 1 0 0)', 'color-mix(in srgb, red, blue)', 'rgb(from red r g b)'])('%s is said to be unread', value => expect(coloursIn(value)).toEqual({ hex: [], unread: 1 }))

  it('are two when a screen can be light or dark', () => expect(coloursIn('light-dark(#111111, oklch(1 0 0))').hex).toEqual(['#111111', '#FFFFFF']))

  it('are as far apart as they look', () => {
    expect(distance('#FFFFFF', '#FFFFFF')).toBe(0)
    expect(distance('#FFFFFF', '#F6F1E7')).toBeLessThan(distance('#FFFFFF', '#1D1B16'))
  })
})

describe('the rules that fit a page', () => {
  const page = on('div a', 'card btn md:flex bg-[#f00]', 'top')
  it.each(['.card', 'div.card > a:hover', '#top .btn::before', '*', ':root', '.btn:not(.other)', '.md\\:flex', '.bg-\\[\\#f00\\]', 'a[href^="http"]', 'body'])('%s does', s => expect(fits(s, page)).toBe(true))
  it.each(['.modal', 'table', '.card .modal', '#menu', 'span.card', '.md\\:block'])('%s does not', s => expect(fits(s, page)).toBe(false))

  const style = (css: string, p = page) => styleOf([css], [], p)
  const colours = (css: string) => [...style(css).colours.keys()]

  it('counts only what the page uses, most of it once per rule', () => {
    expect([...style('.card{color:#111111;background:#222222}.btn{color:#111111}.modal{color:#333333}').colours]).toEqual([['#111111', 2], ['#222222', 1]])
  })
  it('looks inside @media and @layer, nested rules too, but not in print or keyframes', () => {
    expect(colours('@media (min-width:1px){@layer x{.card{color:#111111;&:hover{color:#222222}.modal{color:#333333}}}}@media print{.card{color:#444444}}@keyframes a{0%{color:#555555}}')).toEqual(['#111111', '#222222'])
  })
  it('fills in variables, and leaves out the ones nothing uses', () => {
    expect(colours(':root{--a:#111111;--b:var(--a);--preset:#FF0000}.card{color:var(--b)}.btn{color:var(--none,#222222)}')).toEqual(['#111111', '#222222'])
    expect(colours(':root{--c:17 17 17}.card{color:rgb(var(--c) / .5)}')).toEqual(['#111111'])
    expect(colours(':root{--a:var(--b);--b:var(--a)}.card{color:var(--a)}')).toEqual([])
  })
  it('lets a later rule of the same selector win', () => {
    expect(colours('.card{color:#111111}.card{color:#222222}:root{--a:#333333}body{--a:#444444}.btn{color:var(--a)}')).toEqual(['#222222', '#444444'])
  })
  it('is not thrown by braces in strings, comments or a sheet that stops halfway', () => {
    expect(colours('/* .card{color:#999999} */.btn::before{content:"}";color:#111111}.card{color:#222222;background:url("x')).toEqual(['#111111', '#222222'])
  })
  it('names the font that leads, without icon fonts and renamed copies', () => {
    const fonts = (css: string) => [...style(css).fonts.keys()]
    expect(fonts('body{font-family:"Open Sans",Arial}.card{font:700 1rem/1.5 Lora,serif}.btn::before{font-family:"Font Awesome 6 Free"}a{font:inherit}')).toEqual(['Open Sans', 'Lora'])
    expect(fonts('body{font-family:__Inter_a1b2c3,__Inter_Fallback_a1b2c3}.card{font-family:InterVariable}')).toEqual(['Inter'])
  })
})

describe('the text of a page', () => {
  it('puts the title and the main part first, and leaves out what nobody sees', () => {
    const { lines, title, language, names } = parsePage(`<!doctype html><html lang="nl-BE"><head><title>Fietsen &amp; meer</title><meta name="description" content="Wij herstellen."></head><body>
      <nav><a href=/>Start</a><a href="/c">Contact</a></nav><main class=page><h1>Eerst <em>herstellen</em></h1><p>Lees <a href="x?a>b">dit</a> eerst.<p>Dan dat.<ul><li>Een<li>Twee</ul></main>
      <div hidden class="secret">Geheim</div><p style="display:none">Weg</p><script>if (a < b) "<p>nee</p>"</script><svg class="logo"><text>Logo</text></svg><noscript>Zet aan</noscript><footer>Gent</footer>`)
    expect(title).toBe('Fietsen & meer')
    expect(language).toBe('nl')
    expect(lines).toEqual(['Fietsen & meer', 'Wij herstellen.', 'Eerst herstellen', 'Lees dit eerst.', 'Dan dat.', 'Een', 'Twee', 'Start', 'Contact', 'Gent'])
    expect(names.classes).toEqual(new Set(['page']))
  })
  it('leaves out a cookie notice, but not a shop that sells cookies', () => {
    const { lines, names } = parsePage('<body class="cookie-ok"><div id="cookie-bar" class="cc"><p>We use cookies.</p><button>Accept</button></div><section class="cookie-list"><p>Chocolate cookies, baked today.</p></section></body>')
    expect(lines).toEqual(['Chocolate cookies, baked today.'])
    expect(names.classes.has('cc')).toBe(false)
  })
  it('survives a page that never closes anything', () => {
    expect(parsePage('<div>'.repeat(20_000) + 'x').lines).toEqual(['x'])
    expect(parsePage('<p class="a').lines).toEqual([])
  })
})

describe('reading a page with its style sheets', () => {
  const WORDS = 'Repair first, then replace. Bike shop keeps your bike on the road in Ghent, every day of the week, for a fair price.'
  const PAGES: Record<string, [string, string]> = {
    '/': ['text/html', `<html lang="en"><head><title>Bike shop</title><link rel="stylesheet" href="/css/main.css"><link rel=stylesheet href="print.css" media=print><style>.own{color:#9C3D1B}</style></head><body><p class="own">${WORDS}</p></body></html>`],
    '/css/main.css': ['text/css', '@import "more.css";body{background:#F6F1E7;font-family:Inter}.none{color:#00FF00}'],
    '/css/more.css': ['text/css', '.own{background:hsl(300 100% 50%)}'],
    '/broken': ['text/html', `<html><head><link rel="stylesheet" href="/gone.css"><link rel="stylesheet" href="/"></head><body><p style="color:#1D1B16">${WORDS}</p></body></html>`],
    '/many': ['text/html', `<html><head>${Array.from({ length: 70 }, (_, i) => `<link rel="stylesheet" href="/css/more.css?${i}">`).join('')}</head><body><p>${WORDS}</p></body></html>`],
    '/inside': ['text/html', `<html><head><link rel="stylesheet" href="http://169.254.169.254/x.css"></head><body><p>${WORDS}</p></body></html>`],
    '/app': ['text/html', '<html><head><title>My app</title></head><body><div id="root"></div><script src="x.js"></script></body></html>']
  }
  let server: http.Server
  let base: string
  const asked: string[] = []
  beforeAll(async () => {
    server = http.createServer((req, res) => {
      asked.push(req.url!)
      const found = PAGES[req.url!.split('?')[0]!]
      if (!found) return res.writeHead(404).end()
      res.setHeader('content-type', found[0])
      res.end(found[1])
    })
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  })
  afterAll(() => server.close())
  const here = { isPublic: (_: string, url: URL) => url.port === new URL(base).port }

  it('finds the sheets, their imports and the blocks on the page', async () => {
    const page = await readWebPage(`${base}/?token=secret#part`, here)
    expect(page).toMatchObject({ address: `${base}/`, cut: true, home: true, language: 'en', title: 'Bike shop', sheets: { found: 2, read: 2 }, fonts: ['Inter'], partly: false })
    expect(page.colours.map(c => c.hex).sort()).toEqual(['#9C3D1B', '#F6F1E7', '#FF00FF'])
    expect(asked).not.toContain('/print.css')
  })
  it('counts a sheet that cannot be read, and never asks for more than the limit', async () => {
    expect((await readWebPage(`${base}/broken`, here)).sheets).toEqual({ found: 2, read: 0 })
    expect((await readWebPage(`${base}/many`, here)).sheets).toEqual({ found: 70, read: MAX_SHEETS })
  })
  it('does not let a page reach inside the network through a sheet', async () => {
    expect((await readWebPage(`${base}/inside`, here)).sheets).toEqual({ found: 1, read: 0 })
  })
  it('stops at a page that has no text of its own', async () => {
    await expect(readWebPage(`${base}/app`, here)).rejects.toThrow('hardly any text')
  })
  it('gives up on a site that is too slow as a whole', async () => {
    await expect(readWebPage(`${base}/`, { ...here, signal: AbortSignal.abort() })).rejects.toThrow('in time')
  })
  it('knows a home page, and what of an address is kept', () => {
    for (const p of ['', '/', '/nl', '/fr-BE/', '/index.html']) expect(isHome(`https://a.be${p}`), p).toBe(true)
    for (const p of ['/contact', '/nl/over']) expect(isHome(`https://a.be${p}`), p).toBe(false)
    expect(keptAddress('https://a.be/x?code=1#y')).toEqual({ address: 'https://a.be/x', cut: true })
    expect(keptAddress('https://a.be/x#y').cut).toBe(false)
  })
})

describe('a web page against the book', () => {
  const doc = fullBook('en', true)
  const web = (over: Partial<WebPage> = {}): Piece => {
    const page: WebPage = { address: 'https://bikeshop.be/', cut: false, title: 'Bike shop', language: 'en', home: true, lines: ['Repair first, then replace.', 'Bike shop is open.'], colours: [{ hex: '#1D1B16', uses: 3 }], unread: 0, fonts: ['Inter'], sheets: { found: 1, read: 1 }, partly: false, ...over }
    return { kind: 'page', name: page.address, text: page.lines.join('\n'), page }
  }
  const on = (p: Piece, n: number) => measure(doc, p).filter(c => c.decisions.includes(n) && c.reason !== 'notRendered')[0]

  it('passes one that keeps it, also when a colour differs by a rounding', () => {
    expect(measure(doc, web({ colours: [{ hex: '#9C3D1C', uses: 1 }] })).filter(c => c.verdict === 'fail')).toEqual([])
    expect(on(web(), 10)).toMatchObject({ verdict: 'pass' })
  })
  it('shows each colour outside the palette with the one that looks most like it', () => {
    const found = on(web({ colours: [{ hex: '#FFFFFF', uses: 5 }, { hex: '#1D1B16', uses: 3 }, { hex: '#000000', uses: 1 }] }), 10)!
    expect(found).toMatchObject({ verdict: 'fail', severity: 'blocker', problem: '2 colours on the page are outside the palette.' })
    expect(found.swatches).toEqual([{ hex: '#FFFFFF', uses: 5, nearest: { hex: '#F6F1E7', name: 'Paper' } }, { hex: '#000000', uses: 1, nearest: { hex: '#1D1B16', name: 'Ink' } }])
  })
  it('never passes colours or fonts that it could not see', () => {
    for (const over of [{ sheets: { found: 2, read: 1 } }, { unread: 1 }, { colours: [] }]) expect(on(web(over), 10), JSON.stringify(over)).toMatchObject({ verdict: 'not-testable' })
    for (const over of [{ sheets: { found: 2, read: 1 } }, { fonts: [] }]) expect(on(web(over), 11), JSON.stringify(over)).toMatchObject({ verdict: 'not-testable' })
    expect(on(web({ fonts: ['Inter', 'Arial'] }), 11)).toMatchObject({ verdict: 'fail', evidence: 'Arial' })
  })
  it('expects the core line on the home page only, in the language of the book', () => {
    const lines = ['Bike shop is open.']
    expect(on(web({ lines }), 6)).toMatchObject({ verdict: 'fail' })
    expect(on(web({ lines, home: false }), 6)).toMatchObject({ verdict: 'not-testable', reason: 'notHome' })
    expect(on(web({ lines, language: 'fr' }), 6)).toMatchObject({ verdict: 'not-testable', reason: 'otherLanguage' })
    expect(on(web({ home: false, language: 'fr' }), 6)).toMatchObject({ verdict: 'pass' })
  })
  it('does not take an address for a misspelt name', () => {
    const spaced = fullBook('en', true)
    const name = (lines: string[]) => measure(spaced, web({ lines })).find(c => c.decisions.includes(8))!.verdict
    expect(name(['BIKE SHOP is open.'])).toBe('fail')
    expect(name(['Bike shop. Mail info@bikeshop.be or see bikeshop.be/contact.'])).toBe('pass')
  })
  it('says in the report what was read, and tells the model what it gets', async () => {
    const p = web({ language: 'fr', partly: true, cut: true, sheets: { found: 3, read: 2 }, colours: [{ hex: '#FF00FF', uses: 2 }] })
    const report = await reviewPiece(doc, p, null, { title: 'Home', date: '2027-01-01' })
    expect(report.page).toEqual({ cut: true, sheets: { found: 3, read: 2 } })
    expect(report.notes.join(' ')).toMatch(/in French; the brand book is in English.*2 of 3 style sheets.*larger than 1 MB/)
    const md = markdownOf(report)
    expect(md).toContain('Piece: https://bikeshop.be/\n')
    expect(md).toContain('#FF00FF (2×), nearest: Rust #9C3D1B')
    expect(reviewPrompt(doc, p).messages[0]!.content).toMatch(/the text of a web page, in the language "fr".*Write reason, fix and beyond in English/)
  })
})

// Each of these once kept the server busy for many seconds: the code of a page is somebody else's.
describe('a page made to keep the server busy', () => {
  const long = (s: string) => s.repeat(Math.floor(1_000_000 / s.length))
  const quick = (work: () => unknown) => {
    const from = performance.now()
    work()
    expect(performance.now() - from).toBeLessThan(3000)
  }
  it.each([['digits', `.a{font:${long('1')}}`], ['addresses', `.a{color:${long('url(')}}`], ['brackets', `.a${long('[')}{color:red}`], ['imports', long('@import ')]])('is done soon with %s', (_, css) => quick(() => [importsOf(css), styleOf([css], [], on('p', 'a'))]))
  it.each([['nested blocks', long('<div>')], ['nested notices', long('<div class=cookie>accept cookie ')]])('is done soon with %s', (_, html) => quick(() => parsePage(html)))
  it.each([['one word', long('a')], ['dashes', long('a-')], ['dots', long('a.')], ['signs', long('@')], ['marks', long('! ')]])('is measured soon with %s', (_, text) => {
    const page: WebPage = { address: 'https://a.be/', cut: false, title: '', language: '', home: true, lines: [text], colours: [], unread: 0, fonts: [], sheets: { found: 0, read: 0 }, partly: false }
    quick(() => measure(fullBook('en', true), { kind: 'page', name: 'a', text, page }))
  })
})

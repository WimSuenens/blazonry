import { expect, test } from './fixtures'
import fs from 'node:fs'
import { addDecision, serializeDoc } from '../../server/interview/brand'
import { fullBook } from '../unit/book-fixture'

// The export page, the style guide, the tokens, the font files and the folder as one zip. A project of its own, with a
// full book that is imported and approved through the same routes the pages use.
test.describe.configure({ mode: 'serial' })

let projectId = ''
const importBook = async (page: import('@playwright/test').Page, name: string, approved: boolean) => {
  await page.goto('/projects')
  await page.getByLabel('Name of the project').fill(name)
  await page.getByRole('button', { name: 'Create the project' }).click()
  await page.getByRole('heading', { name, level: 1 }).waitFor()
  const id = new URL(page.url()).pathname.split('/').pop()!
  const text = serializeDoc(fullBook('en', approved)).replace('name: Bike shop', `name: ${name}`).replace('# Bike shop', `# ${name}`)
  const imported = await page.request.post(`/api/projects/${id}/brand`, { data: { text, replace: true } })
  expect(imported.ok(), await imported.text()).toBe(true)
  return id
}

// The names in a zip, from its central directory.
function names(file: Buffer): string[] {
  const end = file.lastIndexOf(Buffer.from([0x50, 0x4B, 0x05, 0x06]))
  let at = file.readUInt32LE(end + 16)
  const out: string[] = []
  for (let i = 0; i < file.readUInt16LE(end + 10); i++) {
    const length = file.readUInt16LE(at + 28)
    out.push(file.toString('utf8', at + 46, at + 46 + length))
    at += 46 + length + file.readUInt16LE(at + 30) + file.readUInt16LE(at + 32)
  }
  return out
}

test('a draft book gets no style guide, and the page says which decisions are still drafts', async ({ page }) => {
  const id = await importBook(page, 'Export draft', false)
  await page.goto(`/projects/${id}/export`)
  await expect(page.getByTestId('guide-needs-approval')).toContainText('Still in draft: D1, D2')
  await expect(page.getByTestId('guide-frame')).toHaveCount(0)
  const refused = await page.request.get(`/api/projects/${id}/guide.html`)
  expect(refused.status()).toBe(409)
  // The tokens and the folder are there all the same, and the folder says what is missing.
  const tokens = await page.request.get(`/api/projects/${id}/tokens.json`)
  expect(tokens.ok()).toBe(true)
  expect(names(Buffer.from(await (await page.request.get(`/api/projects/${id}/bundle.zip`)).body()))).not.toContain('branding/style-guide.html')
})

test('an approved book has a style guide, tokens and one folder to download', async ({ page }) => {
  projectId = await importBook(page, 'Export shop', true)
  await page.goto(`/projects/${projectId}/export`)
  await expect(page.getByTestId('export-facts')).toHaveText('Status approved, version 1.')
  const frame = page.frameLocator('[data-testid=guide-frame]')
  await expect(frame.getByRole('heading', { name: 'Is this on-brand?' })).toBeVisible()
  await expect(frame.getByText('Repair first, then replace.').first()).toBeVisible()

  const [guide] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-guide').getByRole('link', { name: 'Download' }).click()])
  expect(guide.suggestedFilename()).toBe('style-guide.html')
  const html = fs.readFileSync((await guide.path())!, 'utf8')
  expect(html).toContain('data-brand-status="approved"')
  expect(html).not.toMatch(/(?:src|href)=["']https?:/)

  const [css] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-tokensCss').getByRole('link', { name: 'Download' }).click()])
  expect(fs.readFileSync((await css.path())!, 'utf8')).toContain('--color-primary: #9c3d1b;')

  const [zip] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-bundle').click()])
  expect(zip.suggestedFilename()).toBe('branding-export-shop-v1.zip')
  expect(names(fs.readFileSync((await zip.path())!))).toEqual(expect.arrayContaining(['branding/brand.md', 'branding/presentation.html', 'branding/style-guide.html', 'branding/brand.tokens.json', 'branding/brand.tokens.css']))
})

test('a font file embeds only with its licence text, and a file that is not a font is refused', async ({ page }) => {
  await page.goto(`/projects/${projectId}/fonts`)
  const heading = page.getByTestId('font').first()
  await expect(heading.getByTestId('font-state')).toContainText('Not embedded: no font file was added.')

  await heading.getByLabel('Font file for Fraunces').setInputFiles({ name: 'logo.ttf', mimeType: 'font/ttf', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>') })
  await expect(page.getByRole('alert')).toContainText('That file is not a font')

  await heading.getByLabel('Font file for Fraunces').setInputFiles('branding/assets/fonts/Fraunces-Variable.ttf')
  await expect(heading.getByTestId('font-state')).toContainText('Not embedded: the licence text is missing.', { timeout: 60_000 })
  await heading.getByLabel('Licence text of Fraunces').fill(fs.readFileSync('branding/assets/fonts/OFL-Fraunces.txt', 'utf8'))
  await heading.getByRole('button', { name: 'Save the licence text' }).click()
  await expect(heading.getByTestId('font-state')).toContainText('Embedded in the presentation and the style guide.')

  // The font is in the book (file: assets/fonts/fraunces.ttf), and inside the pages that go out.
  const book = await (await page.request.get(`/api/projects/${projectId}/brand.md`)).text()
  expect(book).toContain('file: assets/fonts/fraunces.ttf')
  for (const page_ of ['presentation.html', 'guide.html']) {
    expect(await (await page.request.get(`/api/projects/${projectId}/${page_}`)).text()).toContain('@font-face { font-family: "Fraunces"')
  }
  const zip = Buffer.from(await (await page.request.get(`/api/projects/${projectId}/bundle.zip`)).body())
  expect(names(zip)).toEqual(expect.arrayContaining(['branding/assets/fonts/fraunces.ttf', 'branding/assets/fonts/LICENSE-fraunces.txt']))

  await heading.getByRole('button', { name: 'Remove the file' }).click()
  await expect(heading.getByTestId('font-state')).toContainText('no font file was added')
  expect(await (await page.request.get(`/api/projects/${projectId}/brand.md`)).text()).not.toContain('assets/fonts/fraunces.ttf')
})

test('the letters of an open font are for who is signed in, and are not looked up when lookups are off', async ({ page, browser }) => {
  // BLAZONRY_NO_LOOKUPS is on in this server.
  expect((await page.request.get('/api/fonts/Archivo?weight=600')).status()).toBe(204)
  const stranger = await browser.newContext({ storageState: { cookies: [], origins: [] } })
  expect((await stranger.request.get('/api/fonts/Archivo?weight=600')).status()).toBe(401)
  await stranger.close()
})

test('a logo file is checked, a concept can be drawn and chosen, and the logo reaches the pages and the folder', async ({ page }) => {
  const svg = (fill: string, extra = '') => `<svg viewBox="0 0 220 60" role="img" aria-label="Export shop"><title>Export shop</title><text x="10" y="42" textLength="190" lengthAdjust="spacingAndGlyphs" font-family="Georgia, serif" font-size="34" fill="${fill}">Export shop</text>${extra}</svg>`
  await page.goto(`/projects/${projectId}/export`)
  await page.getByTestId('step-draw').getByRole('link', { name: 'Draw' }).click()
  await expect(page.getByTestId('logo-none')).toBeVisible()
  const primary = page.locator('[data-testid=logo-variant][data-variant=primary]')
  const upload = primary.getByLabel('SVG file for the Primary logo')

  // A click on the button opens the file window: the input behind it is not on screen.
  const [window] = await Promise.all([page.waitForEvent('filechooser'), primary.getByText('Choose a file').click()])
  await window.setFiles({ name: 'logo.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg('#FF0000', '<script>alert(1)</script>')) })
  await expect(primary.getByTestId('logo-error')).toContainText('not in the palette')
  await expect(page.getByTestId('logo-error')).toContainText('script')
  expect(await (await page.request.get(`/api/projects/${projectId}/brand.md`)).text()).not.toContain('assets/logo-primary.svg')

  await page.getByTestId('logo-draw').click()
  await expect(page.getByTestId('logo-concept')).toHaveCount(3)
  await page.getByTestId('logo-concept').nth(1).getByTestId('logo-use').click()
  await expect(page.getByTestId('logo-status')).toContainText('Concept. A designer should finish it')
  const served = await page.request.get(`/api/projects/${projectId}/logo/logo/primary.svg`)
  expect(served.headers()['content-security-policy']).toContain('default-src \'none\'')
  expect(await served.text()).toContain('xmlns="http://www.w3.org/2000/svg"')

  const book = await (await page.request.get(`/api/projects/${projectId}/brand.md`)).text()
  expect(book).toContain('logo_status: concept')
  expect(await (await page.request.get(`/api/projects/${projectId}/presentation.html`)).text()).toMatch(/data-logo-status="concept"[^>]*><svg class="logo"/)
  expect(await (await page.request.get(`/api/projects/${projectId}/guide.html`)).text()).toMatch(/data-logo-status="concept"[^>]*><svg class="logo"/)
  expect(names(Buffer.from(await (await page.request.get(`/api/projects/${projectId}/bundle.zip`)).body()))).toContain('branding/assets/logo-primary.svg')

  await upload.setInputFiles({ name: 'logo.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg('#1D1B16')) })
  await expect(page.getByTestId('logo-status')).toContainText('Your own file')
  expect(await (await page.request.get(`/api/projects/${projectId}/brand.md`)).text()).toContain('logo_status: final')
  await primary.getByRole('button', { name: 'Remove' }).click()
  await expect(page.getByTestId('logo-none')).toBeVisible()
})

test('an icon set is measured, and one that draws another stroke than the decision is not written into the book', async ({ page }) => {
  // Lookups are switched off in this server (BLAZONRY_NO_LOOKUPS): the installed Heroicons is measured, Lucide is not.
  await page.goto(`/projects/${projectId}/export`)
  await page.getByTestId('step-draw').getByRole('link', { name: 'Draw' }).click()
  await page.getByTestId('page-icons').click()
  await expect(page.getByTestId('icons-none')).toBeVisible()
  await expect(page.getByTestId('icons-decided')).toContainText('name no stroke')
  const lucide = page.locator('[data-testid=icon-set][data-prefix=lucide]')
  await lucide.getByRole('button', { name: 'Measure Lucide' }).click()
  await expect(lucide.getByTestId('icon-result')).toContainText('Not measured')
  const heroicons = page.locator('[data-testid=icon-set][data-prefix=heroicons]')
  await heroicons.getByRole('button', { name: 'Measure Heroicons' }).click()
  await expect(heroicons.getByTestId('icon-measured')).toContainText('Measured: 1.5 px on a 24 px grid')
  await expect(heroicons.getByTestId('icon-measured')).toContainText('Licence MIT (open)')
  await heroicons.getByTestId('icon-use').click()
  await expect(page.getByTestId('icons-current')).toContainText('Heroicons, 24 px grid, 1.5 px stroke.')
  await expect(page.getByTestId('icons-current')).toContainText('licence text could not be copied')
  const book = await (await page.request.get(`/api/projects/${projectId}/brand.md`)).text()
  expect(book).toMatch(/icons:\n {2}- set: Heroicons\n {4}source: https:\/\/github.com\/tailwindlabs\/heroicons\n {4}licence: open\n {4}size: 24\n {4}stroke: 1.5/)
  expect(await (await page.request.get(`/api/projects/${projectId}/guide.html`)).text()).toContain('Icons: Heroicons, open, https://github.com/tailwindlabs/heroicons')

  // A book whose decision says 2 px: Heroicons is measured and refused, with both numbers.
  const other = await importBook(page, 'Stroke shop', false)
  const doc = fullBook('en', false)
  addDecision(doc, 'Imagery', 'Outline icons with a 2 px stroke.', 13)
  const text = serializeDoc(doc).replace('name: Bike shop', 'name: Stroke shop').replace('# Bike shop', '# Stroke shop')
  expect((await page.request.post(`/api/projects/${other}/brand`, { data: { text, replace: true } })).ok()).toBe(true)
  await page.goto(`/projects/${other}/icons`)
  await expect(page.getByTestId('icons-decided')).toContainText('stroke of 2 px')
  const again = page.locator('[data-testid=icon-set][data-prefix=heroicons]')
  await again.getByRole('button', { name: 'Measure Heroicons' }).click()
  await expect(again.getByTestId('icon-verdict')).toContainText('draws with 1.5 px and the decisions say 2 px')
  await expect(again.getByTestId('icon-use')).toHaveCount(0)
  const refused = await page.request.post(`/api/projects/${other}/icons/use`, { data: { prefix: 'heroicons' } })
  expect(refused.status()).toBe(409)
  expect(await (await page.request.get(`/api/projects/${other}/brand.md`)).text()).not.toContain('icons:')
  // Only offered sets are read: nothing a person types becomes an address.
  expect((await page.request.post(`/api/projects/${other}/icons/measure`, { data: { prefix: '../../etc' } })).ok()).toBe(true)
})

test('own icons are drawn in three directions on the decided stroke, one is kept for each concept, and they reach the pages and the folder', async ({ page }) => {
  // The previous test chose Heroicons (1.5 px) for this project; no model is set, so the drawings are placeholders.
  await page.goto(`/projects/${projectId}/icons`)
  await page.getByTestId('own-icons-link').click()
  await expect(page.getByTestId('own-rules')).toContainText('24 px grid with a 1.5 px stroke, as measured for the library set')
  await page.getByTestId('own-concepts').fill('Repair\nWheel\nWarranty')
  await page.getByTestId('own-draw').click()
  await expect(page.getByTestId('own-error')).toContainText('Name 4 to 8 concepts')

  await page.getByTestId('own-concepts').fill('Repair\nWheel\nWarranty\nWorkshop')
  await page.getByTestId('own-draw').click()
  await expect(page.getByTestId('own-row')).toHaveCount(4)
  await expect(page.getByTestId('own-placeholder')).toBeVisible()
  await expect(page.getByTestId('own-cell')).toHaveCount(12)
  for (const img of await page.getByTestId('own-cell').locator('img').all()) await expect.poll(() => img.evaluate(i => (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth > 0)).toBe(true)

  // Two directions merged: the set is one hand, so it is kept.
  await page.getByLabel('wheel, direction B').check()
  await page.getByTestId('own-save').click()
  await expect(page.getByTestId('own-icon')).toHaveCount(4)
  await expect(page.getByTestId('own-kept')).toContainText('A concept. A designer should finish the set')
  const book = await (await page.request.get(`/api/projects/${projectId}/brand.md`)).text()
  expect(book).toMatch(/- set: Export shop icons\n {4}source: custom\n {4}path: assets\/icons\n {4}size: 24\n {4}stroke: 1.5/)
  expect(book).toContain('- set: Heroicons')
  for (const html of ['presentation.html', 'guide.html']) {
    const text = await (await page.request.get(`/api/projects/${projectId}/${html}`)).text()
    expect(text.match(/data-icon-set="Export shop icons"/g)).toHaveLength(4)
  }
  const zip = names(Buffer.from(await (await page.request.get(`/api/projects/${projectId}/bundle.zip`)).body()))
  expect(zip).toEqual(expect.arrayContaining(['branding/assets/icons/repair.svg', 'branding/assets/icons/workshop.svg', 'branding/assets/icons/icons.svg', 'branding/assets/icons/sheet.html']))

  // A drawing that is not an icon of this set is refused when it is kept: nothing outside the drawn concepts is kept.
  const refused = await page.request.post(`/api/projects/${projectId}/icons/own/save`, { data: { picks: { repair: 'A', wheel: 'Z' } } })
  expect(refused.status()).toBe(400)
  const unknown = await page.request.get(`/api/projects/${projectId}/icons/own/icon/..%2F..%2Fx.svg`)
  expect(unknown.status()).toBe(404)

  await page.getByRole('button', { name: 'Remove the set' }).click()
  await expect(page.getByTestId('own-none')).toBeVisible()
  expect(await (await page.request.get(`/api/projects/${projectId}/brand.md`)).text()).not.toContain('source: custom')
})

test('a layout is chosen for each template with a comment, and the templates reach the guide and the folder', async ({ page }) => {
  const logo = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100" role="img" aria-label="Shop"><title>Shop</title><text x="10" y="64" textLength="280" lengthAdjust="spacingAndGlyphs" font-family="Fraunces, serif" font-size="52" fill="#1D1B16">Shop</text></svg>'
  const added = await page.request.put(`/api/projects/${projectId}/logo/primary`, { multipart: { file: { name: 'logo.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(logo) } } })
  expect(added.ok(), await added.text()).toBe(true)
  await page.goto(`/projects/${projectId}/export`)
  await page.getByTestId('page-templates').click()
  await expect(page.getByTestId('template-type')).toHaveCount(7)
  for (const img of await page.getByTestId('template-type').first().locator('img').all()) await expect.poll(() => img.evaluate(i => (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth > 0)).toBe(true)

  const social = page.getByTestId('template-type').filter({ has: page.locator('[data-testid="choose-social-square"]') })
  await social.getByTestId('layout-social-square-B').check()
  await social.getByTestId('note-social-square').fill('Use the spring photo.')
  await social.getByTestId('choose-social-square').click()
  await expect(page.getByTestId('templates-saved')).toBeVisible()
  await expect(page.getByTestId('chosen-social-square')).toContainText('social-square-v1')
  await page.getByTestId('layout-slide-B').check()
  await page.getByTestId('choose-slide').click()
  await expect(page.getByTestId('chosen-slide')).toBeVisible()

  const file = (await page.getByTestId('chosen-social-square').locator('a').first().innerText()).trim()
  const template = await page.request.get(`/api/projects/${projectId}/templates/${file}`)
  expect(template.headers()['content-security-policy']).toContain('default-src \'none\'')
  const html = await template.text()
  expect(html).toContain('example')
  expect(html).toContain('Repair first, then replace.')
  const record = await (await page.request.get(`/api/projects/${projectId}/templates/templates.md`)).text()
  expect(record).toContain('Use the spring photo.')
  expect((await page.request.get(`/api/projects/${projectId}/templates/nothing.html`)).status()).toBe(404)
  expect((await page.request.get(`/api/projects/${projectId}/templates/mockup/social-square/Z-post.svg`)).status()).toBe(404)
  const mockup = await page.request.get(`/api/projects/${projectId}/templates/mockup/social-square/B-post.svg`)
  expect(mockup.headers()['content-type']).toContain('image/svg+xml')

  // Word and PowerPoint: the browser has made the logo into an image, and the files are downloads with their own type.
  await page.getByTestId('choose-letter').click()
  await expect(page.getByTestId('office-letter').locator('a[download$=".dotx"]')).toBeVisible()
  await expect(page.getByTestId('without-logo')).toHaveCount(0)
  for (const [type, kind, mime] of [['letter', 'docx', 'wordprocessingml.document'], ['slide', 'potx', 'presentationml.template']]) {
    const office = await page.request.get((await page.getByTestId(`office-${type}`).locator(`a[download$=".${kind}"]`).getAttribute('href'))!)
    expect(office.headers()['content-type']).toContain(mime)
    expect(office.headers()['content-disposition']).toContain('attachment')
    expect(names(Buffer.from(await office.body())).some(n => n.endsWith('/media/logo.png')), `${type} has the logo`).toBe(true)
  }
  expect((await page.request.put(`/api/projects/${projectId}/templates/mark`, { data: { key: 'x'.repeat(64), png: 'AAAA' } })).status()).toBe(409)

  const refused = await page.request.post(`/api/projects/${projectId}/templates/choose`, { data: { type: 'slide', layout: 'Z', note: '' } })
  expect(refused.status()).toBe(422)

  const guide = await (await page.request.get(`/api/projects/${projectId}/guide.html`)).text()
  expect(guide).toContain(`href="templates/${file}"`)
  const zip = names(Buffer.from(await (await page.request.get(`/api/projects/${projectId}/bundle.zip`)).body()))
  expect(zip).toEqual(expect.arrayContaining([`branding/templates/${file}`, 'branding/templates/templates.md', 'branding/templates/mockups/social-square-B-post.svg', 'branding/templates/mockups/slide-B-statement.svg']))

  await page.getByTestId('remove-slide').click()
  await expect(page.getByTestId('chosen-slide')).toHaveCount(0)
})

test('a piece is reviewed against the book: measured findings, what could not be tested, and the report in the folder', async ({ page }) => {
  await page.goto(`/projects/${projectId}/export`)
  await page.getByTestId('page-review').click()
  await expect(page.getByTestId('review-run')).toBeDisabled()

  await page.getByTestId('review-title').fill('Spring flyer')
  await page.getByTestId('review-text').fill('Replace first, then repair. Visit EXPORT SHOP today!')
  await page.getByTestId('review-run').click()
  await expect(page.getByTestId('review-result')).toBeVisible()
  await expect(page.getByTestId('review-summary')).toContainText('decisions were tested')
  // No model in the e2e instance: the report says so, and measures what it can.
  await expect(page.getByTestId('review-note').first()).toContainText('No model was used')
  const blockers = page.locator('[data-testid=review-finding][data-severity=blocker]')
  await expect(blockers).toHaveCount(2)
  await expect(page.getByTestId('review-result')).toContainText('D8')
  await expect(page.getByTestId('review-result')).toContainText('EXPORT SHOP')
  await expect(page.getByTestId('review-coverage')).toContainText('Purpose: 0 found, 0 passed, 2 not testable')

  // An HTML file: a colour outside the palette and a font outside the brand are found.
  await page.getByTestId('review-how-file').check()
  await page.getByTestId('review-file').setInputFiles({ name: 'flyer.html', mimeType: 'text/html', buffer: Buffer.from('<p style="color:#123456;font-family:Arial">Repair first, then replace. Export shop repairs bikes.</p>') })
  await page.getByTestId('review-run').click()
  await expect(page.locator('[data-testid=review-finding]').filter({ hasText: '#123456' })).toHaveCount(1)
  await expect(page.locator('[data-testid=review-finding]').filter({ hasText: 'Arial' })).toHaveCount(1)

  // A clean piece breaks nothing that can be tested.
  await page.getByTestId('review-how-text').check()
  await page.getByTestId('review-text').fill('Repair first, then replace. Export shop fixes bikes.')
  await page.getByTestId('review-run').click()
  await expect(page.getByTestId('review-none')).toBeVisible()
  await expect(page.getByTestId('review-kept')).toHaveCount(3)

  const kept = (await (await page.request.get(`/api/projects/${projectId}/review`)).json()).reviews as { ref: string, title: string }[]
  const md = await (await page.request.get(`/api/projects/${projectId}/review/${kept[2]!.ref}?format=md`)).text()
  expect(md).toContain('# Brand review: Spring flyer')
  const zip = names(Buffer.from(await (await page.request.get(`/api/projects/${projectId}/bundle.zip`)).body()))
  expect(zip.filter(n => n.startsWith('branding/reviews/'))).toHaveLength(3)

  expect((await page.request.get(`/api/projects/${projectId}/review/nothing`)).status()).toBe(404)
  expect((await page.request.post(`/api/projects/${projectId}/review/run`, { data: { kind: 'text', text: '   ' } })).status()).toBe(422)
  expect((await page.request.post(`/api/projects/${projectId}/review/run`, { data: { kind: 'text', text: 'x'.repeat(200_001) } })).status()).toBe(400)

  await page.getByTestId(`review-remove-${kept[0]!.ref}`).click()
  await expect(page.getByTestId('review-kept')).toHaveCount(2)
})

test('a refusal of the server is shown in the language the person reads', async ({ page }) => {
  await page.goto('/projects')
  await page.getByLabel('Name of the project').fill('Empty shop')
  await page.getByRole('button', { name: 'Create the project' }).click()
  await page.getByRole('heading', { name: 'Empty shop', level: 1 }).waitFor()
  const id = new URL(page.url()).pathname.split('/').pop()!
  for (const [prefix, said] of [['/nl', 'Het merkboek bevat nog geen beslissingen.'], ['/fr', 'La charte ne contient encore aucune décision.'], ['', 'The brand book holds no decisions yet.']] as const) {
    await page.goto(`${prefix}/projects/${id}/review`)
    await page.getByTestId('review-text').fill('Some text.')
    await page.getByTestId('review-run').click()
    await expect(page.getByTestId('review-error')).toContainText(said)
  }
})

test('the server says it is healthy, every response carries the security headers, and the footer offers the source', async ({ page }) => {
  const health = await page.request.get('/api/health')
  expect(health.status()).toBe(200)
  expect(await health.json()).toEqual({ ok: true })
  for (const path of ['/login', '/api/health', '/api/session']) {
    const headers = (await page.request.get(path)).headers()
    expect(headers['x-content-type-options'], path).toBe('nosniff')
    expect(headers['x-frame-options'], path).toBe('SAMEORIGIN')
    expect(headers['referrer-policy'], path).toBe('same-origin')
  }
  // A built page keeps the stricter policy of its own route.
  const guide = await page.request.get(`/api/projects/${projectId}/guide.html`)
  expect(guide.headers()['x-content-type-options']).toBe('nosniff')
  await page.goto('/login')
  await expect(page.getByRole('link', { name: 'Source code' })).toHaveAttribute('href', 'https://github.com/WimSuenens/blazonry')
})

test('a made-up forwarded address does not get a client a new allowance', async ({ page }) => {
  const statuses = []
  for (let i = 0; i < 14; i++) statuses.push((await page.request.post('/api/setup/options', { data: {}, headers: { 'x-forwarded-for': `198.51.100.${i}` } })).status())
  expect(statuses.at(-1)).toBe(429)
})

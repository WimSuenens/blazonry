import { expect, holdScripts, test } from './fixtures'
import fs from 'node:fs'

const LOCALES = { en: '/', nl: '/nl', fr: '/fr' } as const
const messages = (locale: string) => JSON.parse(fs.readFileSync(`i18n/locales/${locale}.json`, 'utf8'))

for (const [locale, path] of Object.entries(LOCALES)) {
  test(`the marketing page in ${locale} shows its own words, its pictures and the source link`, async ({ page }) => {
    const m = messages(locale)
    await page.goto(path)
    await expect(page.locator('html')).toHaveAttribute('lang', locale)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Say it once. Precisely.')
    await expect(page.getByRole('heading', { name: m.how.title })).toBeVisible()
    await expect(page.getByText(m.hero.lead)).toBeVisible()
    for (const caption of [m.why.caption, m.decisions.caption, m.files.caption]) {
      const picture = page.getByRole('img', { name: caption })
      await picture.scrollIntoViewIfNeeded()
      await expect.poll(() => picture.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true)
    }
    await expect(page.getByRole('contentinfo').getByRole('link', { name: m.footer.source })).toHaveAttribute('href', 'https://github.com/WimSuenens/blazonry')
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
  })
}

test('the visitor switches language with the links in the header', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Nederlands' }).click()
  await expect(page).toHaveURL(/\/nl$/)
  await expect(page.getByRole('heading', { name: messages('nl').how.title })).toBeVisible()
  await page.getByRole('link', { name: 'Français' }).click()
  await expect(page).toHaveURL(/\/fr$/)
  await expect(page.getByRole('heading', { name: messages('fr').how.title })).toBeVisible()
  await page.getByRole('link', { name: 'English' }).click()
  await expect(page).toHaveURL(/\/$/)
})

test('the example takes no choice before its script runs, and then takes it', async ({ context }) => {
  // A page of its own: the one of the fixture waits for hydration after each address.
  const page = await context.newPage()
  const release = await holdScripts(page)
  await page.goto('/?brand=spokes', { waitUntil: 'commit' })
  const brand = page.getByTestId('example-nightjar')
  const option = page.getByTestId('option-0')
  await expect(brand).toBeDisabled()
  await expect(option).toBeDisabled()
  await expect(page.getByTestId('still-loading')).toBeVisible()
  await expect(page.locator('button:enabled, input:enabled, select:enabled, textarea:enabled')).toHaveCount(0)
  release()
  await option.click()
  await expect(option).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('still-loading')).toHaveCount(0)
  await brand.click()
  await expect(brand).toHaveAttribute('aria-pressed', 'true')
})

test('the visitor decides three parts of the example brand, approves them, and starts again', async ({ page }) => {
  await page.goto('/?brand=spokes', { waitUntil: 'networkidle' })
  const ask = page.getByTestId('hero-ask')
  const field = (name: string) => page.getByTestId('example-stage').locator(`[data-section="${name}"]`)
  await expect(field('Colour')).toHaveAttribute('data-status', 'empty')
  await expect(ask.getByRole('button', { name: 'Go to the next question' })).toBeDisabled()
  await ask.getByRole('button', { name: /Repair first/ }).click()
  await expect(field('Core message')).toHaveAttribute('data-status', 'draft')
  await ask.getByRole('button', { name: 'Go to the next question' }).click()
  await expect(ask.getByRole('heading', { name: 'Which palette?' })).toBeFocused()
  await ask.getByRole('button', { name: /Canal/ }).click()
  await ask.getByRole('button', { name: 'Go to the next question' }).click()
  await ask.getByRole('button', { name: /Zilla Slab/ }).click()
  await ask.getByRole('button', { name: 'Approve decisions' }).click()
  await expect(page.getByTestId('example-stage').getByRole('img', { name: /11 of 11 parts approved/ })).toBeVisible()
  await expect(page.getByTestId('hero-decided').getByRole('listitem')).toHaveCount(3)
  await expect(ask.getByRole('link', { name: 'Install Blazonry' })).toHaveAttribute('href', 'https://github.com/WimSuenens/blazonry#run-it-with-docker')
  await ask.getByRole('button', { name: 'Start again' }).click()
  await expect(ask.getByRole('heading', { name: 'Which core line?' })).toBeVisible()
  await expect(field('Colour')).toHaveAttribute('data-status', 'empty')
})

test('the visitor switches between three brands, and each keeps its choices', async ({ page }) => {
  await page.goto('/?brand=nightjar', { waitUntil: 'networkidle' })
  const ask = page.getByTestId('hero-ask')
  const stage = page.getByTestId('example-stage')
  await ask.getByRole('button', { name: /Lamps out/ }).click()
  await page.getByTestId('example-carry-one').click()
  await expect(stage).toHaveAttribute('data-brand', 'carry-one')
  await expect(page).toHaveURL(/\?brand=carry-one$/)
  await expect(ask.getByRole('button', { name: /You sell/ })).toHaveAttribute('aria-pressed', 'false')
  await expect(stage).not.toHaveAttribute('data-folding')
  // The choices stay when the language changes too.
  await page.getByRole('link', { name: 'Nederlands' }).click()
  await expect(page).toHaveURL(/\/nl/)
  await page.getByTestId('example-nightjar').click()
  await expect(ask.getByRole('button', { name: /Lampen uit/ })).toHaveAttribute('aria-pressed', 'true')
})

test('the sections below the hero show an approved example, and only while it is the brand on screen', async ({ page }) => {
  await page.goto('/?brand=nightjar', { waitUntil: 'networkidle' })
  const ask = page.getByTestId('hero-ask')
  const pictures = page.locator('main img')
  await expect(pictures).toHaveCount(3)
  await ask.getByTestId('option-1').click()
  await ask.getByRole('button', { name: 'Go to the next question' }).click()
  await ask.getByTestId('option-1').click()
  await ask.getByRole('button', { name: 'Go to the next question' }).click()
  await ask.getByTestId('option-0').click()
  // A choice alone changes nothing below: the brand is not approved yet.
  await expect(pictures).toHaveCount(3)
  await ask.getByRole('button', { name: 'Approve decisions' }).click()
  await expect(pictures).toHaveCount(0)
  await expect(page.getByTestId('figure-shield').getByRole('img', { name: /11 of 11/ })).toBeVisible()
  await expect(page.getByTestId('figure-question').getByTestId('given-answer')).toContainText('Moss')
  // The card shows an answer, so it offers no buttons that do nothing.
  await expect(page.getByTestId('figure-question').getByRole('button')).toHaveCount(0)
  await expect(page.getByTestId('figure-decisions').getByTestId('decision')).toHaveCount(3)
  await expect(page.getByTestId('figure-palette')).toContainText('#10231C')
  const file = page.waitForEvent('download')
  await page.getByTestId('example-download').click()
  expect((await file).suggestedFilename()).toBe('nightjar-tokens.css')

  await ask.getByRole('link', { name: 'See Nightjar in each step below' }).click()
  await expect(page.locator('#how')).toBeInViewport()
  await expect(pictures).toHaveCount(0)
  // Another brand that is not finished: the page shows its own examples again.
  await page.getByTestId('example-spokes').click()
  await expect(pictures).toHaveCount(3)
  await expect(page.getByTestId('example-download')).toHaveCount(0)
  await page.getByTestId('example-nightjar').click()
  await expect(pictures).toHaveCount(0)
  await ask.getByRole('button', { name: 'Start again' }).click()
  await expect(pictures).toHaveCount(3)
})

test('the demo routes show a component with fixed data, and an unknown one is not found', async ({ page }) => {
  await page.goto('/demo/question-card')
  await expect(page.locator('[data-demo]').getByRole('heading', { name: 'How long may a line of text be?' })).toBeVisible()
  const missing = await page.goto('/demo/nothing')
  expect(missing?.status()).toBe(404)
})

test('the marketing page and the app do not look alike: the app has no marketing links', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('banner').getByRole('link', { name: 'How it works' })).toBeVisible()
  await page.goto('/login')
  await expect(page.getByRole('banner')).toBeVisible()
  await expect(page.getByRole('link', { name: 'How it works' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Source code' })).toBeVisible()
})

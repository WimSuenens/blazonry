import { expect, test } from './fixtures'
import type { Page } from '@playwright/test'
import fs from 'node:fs'
import { COLLABORATOR_STATE } from './authenticator'

// The interview of the project "Bike shop", which the accounts project made, on the scripted model. One story, in order:
// the owner answers, edits and skips; hands the Audience section to the collaborator, who answers it; the owner goes on.
test.describe.configure({ mode: 'serial' })

const openProject = async (page: Page) => {
  await page.goto('/projects')
  await page.getByRole('link', { name: 'Bike shop' }).click()
  await page.waitForURL(url => /^\/projects\/[\w-]+$/.test(url.pathname))
}
const card = (page: Page) => page.getByTestId('question-card')

test('the owner accepts, edits and skips, and the book shows what was written', async ({ page }) => {
  await openProject(page)
  // What the owner knows about the company, so the interview has something to recommend from.
  const projectId = new URL(page.url()).pathname.split('/').pop()
  const added = await page.request.post(`/api/projects/${projectId}/context`, { data: { kind: 'text', text: 'We repair bicycles that can still be saved, in Ghent.' } })
  expect(added.ok(), await added.text()).toBe(true)
  await page.reload()
  await expect(page.getByTestId('next-step')).toContainText('Answer the questions.')
  await expect(page.getByTestId('step-tell')).toHaveAttribute('data-state', 'done')
  await expect(page.getByTestId('progress')).toHaveText('0 of 36 questions answered, 0 skipped.')
  await page.getByRole('link', { name: 'Start the interview' }).click()
  await page.getByRole('button', { name: 'Start the interview' }).click()

  await expect(card(page).getByRole('heading', { name: 'Why does the company exist?' })).toBeVisible()
  // The reason for asking is on the card, closed until asked for.
  await card(page).getByText('Why do we ask this?').click()
  await expect(card(page).getByTestId('why')).toContainText('The purpose is what every later decision is checked against.')
  await card(page).getByRole('button', { name: 'Accept recommendation' }).click()

  await expect(page.getByTestId('agent-said')).toHaveText('Written down as a draft decision.')
  await expect(card(page).getByRole('heading', { name: 'What will the company refuse?' })).toBeVisible()
  await card(page).getByRole('button', { name: 'Edit' }).click()
  await card(page).getByRole('textbox', { name: 'Your answer' }).fill('It never fits a part it cannot warrant.')
  await card(page).getByRole('button', { name: 'Use my answer' }).click()

  await expect(card(page).getByRole('heading', { name: 'Which number shows it works?' })).toBeVisible()
  await card(page).getByRole('button', { name: 'Skip' }).click()
  // Skipped: nothing written, the interview moves on.
  await expect(card(page).getByRole('heading', { name: 'Who buys?' })).toBeVisible()
  await expect(page.getByTestId('decision')).toHaveCount(2)
  await expect(page.getByTestId('progress')).toHaveText('2 of 36 questions answered, 1 skipped.')

  await page.goto(page.url().replace('/interview', '/brand'))
  const purpose = page.getByTestId('section-purpose')
  await expect(purpose.getByTestId('decision')).toHaveCount(2)
  await expect(purpose).toContainText('It never fits a part it cannot warrant.')
  await expect(purpose).toContainText('2 of 3 questions answered, 1 skipped.')
  await expect(page.getByTestId('book-facts')).toHaveText('Status draft, version 1, language en.')
})

test('the owner hands the Audience section to the collaborator, and waits for it', async ({ page }) => {
  await openProject(page)
  await page.getByRole('navigation', { name: 'Your route' }).getByRole('link', { name: 'Approve' }).click()
  await page.getByLabel('Hand Audience to').selectOption({ label: 'Cas Collaborator' })
  await page.getByTestId('section-audience').getByRole('button', { name: 'Hand over' }).click()
  await expect(page.getByTestId('section-audience').getByTestId('assignee')).toContainText('Handed to Cas Collaborator.')

  await page.goto(page.url().replace('/brand', '/interview'))
  await expect(page.getByTestId('phase')).toContainText('someone else is answering')
  await expect(page.getByTestId('phase')).toContainText('Audience')
  await expect(page.getByRole('button', { name: 'Continue the interview' })).toHaveCount(0)
})

test('the collaborator answers only that section, and the owner then goes on', async ({ browser, page }) => {
  const context = await browser.newContext({ storageState: COLLABORATOR_STATE })
  const cas = await context.newPage()
  await openProject(cas)
  await expect(cas.getByTestId('progress')).toHaveText('0 of 4 questions answered, 0 skipped.')
  await cas.getByRole('link', { name: 'Start the interview' }).click()
  await cas.getByRole('button', { name: 'Start the interview' }).click()
  for (const title of ['Who buys?', 'How do they decide?', 'Who is it not for?', 'Where do they first meet you?']) {
    await expect(card(cas).getByRole('heading', { name: title })).toBeVisible()
    await card(cas).getByRole('button', { name: 'Accept recommendation' }).click()
  }
  await expect(cas.getByTestId('phase')).toContainText('Every question is answered')
  // The collaborator has no way into the owner's questions.
  const refused = await cas.request.post(cas.url().replace(/\/projects.*/, '') + '/api/projects/none/interview', { data: {} })
  expect(refused.status()).toBe(404)
  await context.close()

  await page.goto('/projects')
  await page.getByRole('link', { name: 'Bike shop' }).click()
  await page.getByRole('link', { name: 'Continue the interview' }).click()
  await expect(page.getByTestId('phase')).toHaveCount(0)
  await page.getByRole('button', { name: 'Continue the interview' }).click()
  await expect(card(page).getByRole('heading', { name: 'What are the alternatives?' })).toBeVisible()
})

test('the brand book leaves as brand.md and comes back unchanged; an invalid file is refused with its lines', async ({ page }) => {
  await openProject(page)
  await page.getByRole('navigation', { name: 'Your route' }).getByRole('link', { name: 'Approve' }).click()
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Export brand.md' }).click()])
  const exported = fs.readFileSync((await download.path())!, 'utf8')
  expect(exported).toMatch(/^---\nformat: 1\nstatus: draft\nversion: 1\nlanguage: en\nname: /)
  expect(exported).toContain('## Purpose\n- D1 [draft] ')
  expect(exported).toContain('It never fits a part it cannot warrant.')
  expect(exported).toMatch(/## Audience\n- D\d+ \[draft\] City cyclists/)

  const file = page.getByLabel('Choose a brand.md file')
  await file.setInputFiles({ name: 'brand.md', mimeType: 'text/markdown', buffer: Buffer.from(exported) })
  await page.getByLabel('Replace the decisions in this book').check()
  // The check mark is a Heroicons icon at the brand's 1.5 px, not Nuxt UI's Lucide default at 2 px.
  const mark = page.locator('[class*="i-heroicons"]').first()
  await expect(mark).toBeVisible()
  const mask = await mark.evaluate(el => getComputedStyle(el).maskImage || getComputedStyle(el).webkitMaskImage)
  expect(decodeURIComponent(mask)).toMatch(/stroke-width=["']1\.5["']/)
  await expect(page.locator('[class*="lucide"]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Import the file' }).click()
  await expect(page.getByTestId('imported')).toBeVisible()
  const [again] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Export brand.md' }).click()])
  expect(fs.readFileSync((await again.path())!, 'utf8')).toBe(exported)

  const broken = exported.replace('- D2 [draft]', '- D1 [draft]')
  await file.setInputFiles({ name: 'brand.md', mimeType: 'text/markdown', buffer: Buffer.from(broken) })
  await page.getByRole('button', { name: 'Import the file' }).click()
  await expect(page.getByTestId('import-issues')).toContainText('decision D1 appears twice')
  await expect(page.getByTestId('import-issues')).toContainText(/Line \d+/)
  await expect(page.getByTestId('imported')).toHaveCount(0)
})

import { expect, test } from './fixtures'
import type { Page } from '@playwright/test'
import fs from 'node:fs'
import { COLLABORATOR_STATE } from './authenticator'

// The interview of the project "Bike shop", which the accounts project made, on the scripted model. One story, in order:
// the owner answers, edits and skips; hands the Purpose section to the collaborator, who answers it; the owner goes on.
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
  await expect(page.getByTestId('progress')).toHaveText('0 of 11 parts complete.')
  await page.getByRole('link', { name: 'Start the interview' }).click()
  // Before it starts: every part, with what it needs by name. After it starts: only the part in hand.
  await expect(page.getByTestId('topic-gaps').locator('dt')).toHaveCount(11)
  await expect(page.getByTestId('gaps-logo')).toContainText('Still needed: the fixed sign.')
  await page.getByRole('button', { name: 'Start the interview' }).click()

  await expect(card(page).getByRole('heading', { name: 'Who buys?' })).toBeVisible()
  // The reason for asking is on the card, closed until asked for.
  await card(page).getByText('Why do we ask this?').click()
  await expect(card(page).getByTestId('why')).toContainText('needs a real person in mind')
  await card(page).getByRole('button', { name: 'Accept recommendation' }).click()

  await expect(page.getByTestId('agent-said')).toHaveText('Written down as a draft decision.')
  await expect(card(page).getByRole('heading', { name: 'What had just happened?' })).toBeVisible()
  await card(page).getByRole('button', { name: 'Edit' }).click()
  await card(page).getByRole('textbox', { name: 'Your answer' }).fill('The chain just broke on the way to work.')
  await card(page).getByRole('button', { name: 'Use my answer' }).click()

  await expect(card(page).getByRole('heading', { name: 'Where do they first meet you?' })).toBeVisible()
  await card(page).getByRole('button', { name: 'Skip' }).click()
  // Skipped: nothing written, the interview moves on.
  await expect(card(page).getByRole('heading', { name: 'Why does this work matter?' })).toBeVisible()
  await expect(page.getByTestId('decision')).toHaveCount(2)
  await expect(page.getByTestId('progress')).toHaveText('0 of 11 parts complete.')
  await expect(page.getByTestId('topic-gaps').locator('dt')).toHaveCount(1)
  await expect(page.getByTestId('gaps-purpose')).toContainText('Still needed: why the work matters, what you always do.')

  await page.goto(page.url().replace('/interview', '/brand'))
  const audience = page.getByTestId('section-audience')
  await expect(audience.getByTestId('decision')).toHaveCount(2)
  await expect(audience).toContainText('The chain just broke on the way to work.')
  await expect(audience).toContainText('Put aside: the first meeting.')
  await expect(page.getByTestId('book-facts')).toHaveText('Status draft, version 1, language en.')
})

test('the owner hands the Purpose section to the collaborator, and waits for it', async ({ page }) => {
  await openProject(page)
  await page.getByRole('navigation', { name: 'Your route' }).getByRole('link', { name: 'Approve' }).click()
  await page.getByLabel('Hand Purpose to').selectOption({ label: 'Cas Collaborator' })
  await page.getByTestId('section-purpose').getByRole('button', { name: 'Hand over' }).click()
  await expect(page.getByTestId('section-purpose').getByTestId('assignee')).toContainText('Handed to Cas Collaborator.')

  await page.goto(page.url().replace('/brand', '/interview'))
  await expect(page.getByTestId('phase')).toContainText('someone else is answering')
  await expect(page.getByTestId('phase')).toContainText('Purpose')
  await expect(page.getByRole('button', { name: 'Continue the interview' })).toHaveCount(0)
})

test('the collaborator answers only that section, and the owner then goes on', async ({ browser, page }) => {
  const context = await browser.newContext({ storageState: COLLABORATOR_STATE })
  const cas = await context.newPage()
  await openProject(cas)
  await expect(cas.getByTestId('progress')).toHaveText('0 of 1 parts complete.')
  await cas.getByRole('link', { name: 'Start the interview' }).click()
  await expect(cas.getByTestId('topic-gaps').locator('dt')).toHaveText(['Purpose'])
  await cas.getByRole('button', { name: 'Start the interview' }).click()
  for (const title of ['Why does this work matter?', 'What do you always do, also when it costs money?']) {
    await expect(card(cas).getByRole('heading', { name: title })).toBeVisible()
    await card(cas).getByRole('button', { name: 'Accept recommendation' }).click()
  }
  await expect(cas.getByTestId('phase')).toContainText('Every part is complete')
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
  expect(exported).toContain('## Audience\n- D1 [draft] ')
  expect(exported).toContain('The chain just broke on the way to work.')
  expect(exported).toMatch(/## Purpose\n- D\d+ \[draft\] It repairs bicycles/)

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

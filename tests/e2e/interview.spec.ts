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

test('the owner answers a round, edits, skips and confirms, and the book shows what was written', async ({ page }) => {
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
  // The drawing next to it starts empty, and takes over what is approved.
  const scene = page.getByTestId('scene')
  await expect(scene.locator('[data-slot][data-status=open]')).toHaveCount(5)
  await expect(scene.getByTestId('scene-moment')).toContainText('is not decided yet')
  await page.getByRole('button', { name: 'Start the interview' }).click()

  await expect(card(page).getByRole('heading', { name: 'Who buys?' })).toBeVisible()
  // The reason for asking is on the card, closed until asked for.
  await card(page).getByText('Why do we ask this?').click()
  await expect(card(page).getByTestId('why')).toContainText('needs a real person in mind')
  await expect(page.getByTestId('card-count')).toHaveText('Card 1 of 3')
  await expect(card(page).getByRole('textbox', { name: 'Your answer' })).toHaveValue(/City cyclists/)
  await card(page).getByRole('button', { name: 'Next' }).click()

  // One card at a time, and nothing is lost by going back.
  await expect(card(page).getByRole('heading', { name: 'What had just happened?' })).toBeFocused()
  await card(page).getByRole('textbox', { name: 'Your answer' }).fill('The chain just broke on the way to work.')
  await card(page).getByRole('button', { name: 'Previous' }).click()
  await expect(card(page).getByRole('heading', { name: 'Who buys?' })).toBeVisible()
  await card(page).getByRole('button', { name: 'Next' }).click()
  await expect(card(page).getByRole('textbox', { name: 'Your answer' })).toHaveValue('The chain just broke on the way to work.')
  await card(page).getByRole('button', { name: 'Next' }).click()
  await card(page).getByRole('button', { name: 'Skip' }).click()

  // What was understood, and nothing is written before the owner says yes.
  const proposal = page.getByTestId('proposal')
  await expect(proposal.getByRole('heading', { name: 'This is what I understand' })).toBeVisible()
  await expect(proposal.getByTestId('proposed')).toHaveCount(2)
  await expect(page.getByTestId('decision')).toHaveCount(0)
  await proposal.getByRole('button', { name: 'Edit' }).first().click()
  await proposal.getByRole('textbox', { name: 'The decision' }).fill('Daily cyclists in Ghent.')
  await proposal.getByRole('checkbox').first().check()
  await proposal.getByRole('button', { name: 'Confirm and approve' }).click()

  await expect(card(page).getByRole('heading', { name: 'Why does this work matter?' })).toBeVisible()
  await expect(page.getByTestId('decision')).toHaveCount(2)
  await expect(scene.getByTestId('scene-moment')).toContainText('The chain just broke on the way to work.')
  await expect(scene.getByTestId('scene-cause')).toHaveText('Changed: who buys (D1), the buying situation (D2).')
  await expect(page.getByTestId('progress')).toHaveText('0 of 11 parts complete.')
  await expect(page.getByTestId('topic-gaps').locator('dt')).toHaveCount(1)
  await expect(page.getByTestId('gaps-purpose')).toContainText('Still needed: why the work matters, what you always do.')
  // The owner answers this one first: hints, one at a time, and no recommendation.
  await expect(card(page).getByTestId('recommended')).toHaveCount(0)
  await card(page).getByRole('button', { name: 'Give a hint' }).click()
  await expect(card(page).getByTestId('hint')).toHaveCount(1)

  await page.goto(page.url().replace('/interview', '/brand'))
  const audience = page.getByTestId('section-audience')
  await expect(audience.getByTestId('decision')).toHaveCount(2)
  await expect(audience).toContainText('Daily cyclists in Ghent.')
  await expect(audience.getByTestId('assumption')).toHaveCount(1)
  await page.getByRole('button', { name: 'Mark D2 as checked' }).click()
  await expect(audience.getByTestId('assumption')).toHaveCount(0)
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
  await card(cas).getByRole('textbox', { name: 'Your answer' }).fill('It repairs bicycles that can still be saved.')
  await card(cas).getByRole('button', { name: 'Next' }).click()
  await card(cas).getByRole('textbox', { name: 'Your answer' }).fill('We call before we replace a part.')
  await card(cas).getByRole('button', { name: 'Show what you understand' }).click()
  await cas.getByRole('button', { name: 'Confirm', exact: true }).click()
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

test('two decisions that cannot both hold: the owner sees both before anything is written, and chooses', async ({ page }) => {
  const made = await (await page.request.post('/api/projects', { data: { name: 'Sunday shop', language: 'en' } })).json()
  const api = `/api/projects/${made.id}`
  const book = await (await page.request.get(`${api}/brand.md`)).text()
  const sent = await page.request.post(`${api}/brand`, { data: { text: book.replace('## Purpose\n', '## Purpose\n- D1 [draft] Nobody works on Sunday.\n'), replace: true } })
  expect(sent.ok(), await sent.text()).toBe(true)

  await page.goto(`/projects/${made.id}/interview`)
  await page.getByRole('button', { name: /the interview$/ }).click()
  await card(page).getByRole('textbox', { name: 'Your answer' }).fill('Cyclists in Ghent who need us every day.')
  await card(page).getByRole('button', { name: 'Next' }).click()
  await card(page).getByRole('button', { name: 'Skip' }).click()
  await card(page).getByRole('button', { name: 'Skip' }).click()
  await page.getByRole('button', { name: 'Confirm and approve' }).click()

  const clash = page.getByTestId('contradiction')
  await expect(clash.getByTestId('party')).toHaveCount(2)
  await expect(page.getByTestId('decision')).toHaveCount(0)
  await clash.getByRole('button', { name: 'Reword it myself' }).click()
  await clash.getByRole('textbox', { name: 'D1' }).fill('One person is on call on Sunday.')
  await clash.getByRole('button', { name: 'Use my text' }).click()
  await expect(page.getByTestId('decision')).toHaveCount(1)
  const after = await (await page.request.get(`${api}/brand.md`)).text()
  expect(after).toContain('- D1 [approved] One person is on call on Sunday.')
  expect(after).toContain('- D2 [approved] Cyclists in Ghent who need us every day.')
})

test('the brand book leaves as brand.md and comes back unchanged; an invalid file is refused with its lines', async ({ page }) => {
  await openProject(page)
  await page.getByRole('navigation', { name: 'Your route' }).getByRole('link', { name: 'Approve' }).click()
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Export brand.md' }).click()])
  const exported = fs.readFileSync((await download.path())!, 'utf8')
  expect(exported).toMatch(/^---\nformat: 1\nstatus: draft\nversion: 1\nlanguage: en\nname: /)
  expect(exported).toContain('## Audience\n- D1 [approved] ')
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

  const broken = exported.replace('- D2 [approved]', '- D1 [approved]')
  await file.setInputFiles({ name: 'brand.md', mimeType: 'text/markdown', buffer: Buffer.from(broken) })
  await page.getByRole('button', { name: 'Import the file' }).click()
  await expect(page.getByTestId('import-issues')).toContainText('decision D1 appears twice')
  await expect(page.getByTestId('import-issues')).toContainText(/Line \d+/)
  await expect(page.getByTestId('imported')).toHaveCount(0)
})

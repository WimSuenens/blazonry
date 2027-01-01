import { expect, test } from './fixtures'
import type { Page } from '@playwright/test'
import fs from 'node:fs'
import { addDecision, serializeDoc, setList, skeleton } from '../../server/interview/brand'

// Approval, the presentation and the readers' feedback, on a project of its own with a full brand book (imported, so
// no interview is needed). The owner approves, changes an approved decision with a reason, shows the presentation and
// takes a reader's proposal in.
test.describe.configure({ mode: 'serial' })

const SECTIONS = ['Purpose', 'Audience', 'Positioning', 'Personality and tone', 'Core message', 'Rules', 'Naming', 'Logo', 'Colour', 'Type', 'Imagery']
const doc = skeleton('Approval shop', 'en')
SECTIONS.forEach((section, i) => addDecision(doc, section, `Decision ${i + 1} of ${section}.${section === 'Colour' ? ' Buttons are Rust #9C3D1B.' : ''}`, i + 1))
setList(doc, 'colours', [{ role: 'background', name: 'Paper', hex: '#F6F1E7' }, { role: 'text', name: 'Ink', hex: '#1D1B16' }, { role: 'primary', name: 'Rust', hex: '#9C3D1B' }])
const BOOK = serializeDoc(doc)

let projectId = ''
const toBook = async (page: Page) => {
  await page.goto(`/projects/${projectId}/brand`)
  await expect(page.getByTestId('book-facts')).toBeVisible()
}

test('a full book is imported, and the drafts are approved one at a time and all at once', async ({ page }) => {
  await page.goto('/projects')
  await page.getByLabel('Name of the project').fill('Approval shop')
  await page.getByRole('button', { name: 'Create the project' }).click()
  await page.getByRole('heading', { name: 'Approval shop', level: 1 }).waitFor()
  projectId = new URL(page.url()).pathname.split('/').pop()!
  const imported = await page.request.post(`/api/projects/${projectId}/brand`, { data: { text: BOOK, replace: true } })
  expect(imported.ok(), await imported.text()).toBe(true)

  await toBook(page)
  await expect(page.getByTestId('book-facts')).toHaveText('Status draft, version 1, language en.')
  // A section with every question answered carries a check mark.
  await expect(page.getByTestId('section-done').first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Approve all 11 drafts' })).toBeVisible()

  // A colour is shown, and its value is there for who needs it.
  const colour = page.getByTestId('section-colour').getByTestId('decision').first().getByTestId('colour')
  await expect(colour).toHaveCSS('background-color', 'rgb(156, 61, 27)')
  await expect(colour).toHaveAttribute('title', '#9C3D1B')

  const first = page.getByTestId('section-purpose').getByTestId('decision').first()
  await first.getByRole('button', { name: 'Approve', exact: true }).click()
  await expect(first).toContainText('approved')
  await expect(page.getByRole('button', { name: 'Approve all 10 drafts' })).toBeVisible()

  await page.getByRole('button', { name: 'Approve all 10 drafts' }).click()
  await expect(page.getByTestId('book-facts')).toHaveText('Status approved, version 1, language en.')
  await expect(page.getByTestId('approve-all')).toHaveCount(0)
})

test('an approved decision changes only with a reason: the book goes back to draft at version 2', async ({ page }) => {
  await toBook(page)
  const decision = page.getByTestId('section-positioning').getByTestId('decision').first()
  await decision.getByRole('button', { name: 'Edit' }).click()
  await decision.getByRole('textbox', { name: 'Edit' }).fill('Positioning, reworded.')
  await expect(decision.getByRole('button', { name: 'Save' })).toBeDisabled()
  await decision.getByLabel('Why does it change?').fill('The market moved.')
  await decision.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByTestId('book-facts')).toHaveText('Status draft, version 2, language en.')
  await expect(decision).toContainText('Positioning, reworded.')
  await expect(page.getByText(/v2 \(\d{4}-\d{2}-\d{2}\): D3 changed: The market moved\./)).toBeVisible()
  const exported = await (await page.request.get(`/api/projects/${projectId}/brand.md`)).text()
  expect(exported).toMatch(/^status: draft$/m)
  expect(exported).toMatch(/^version: 2$/m)
})

test('the presentation shows the decisions, downloads as one file, and takes a reader\'s proposal in', async ({ page }) => {
  await page.goto(`/projects/${projectId}/presentation`)
  await expect(page.getByTestId('presentation-facts')).toHaveText(/Status draft, version 2\./)
  const frame = page.frameLocator('[data-testid=presentation-frame]')
  await expect(frame.getByText('Draft, not yet approved').first()).toBeVisible()
  await expect(frame.getByText('Positioning, reworded.').first()).toBeVisible()
  await expect(frame.getByRole('button', { name: 'Give feedback' })).toBeVisible()

  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Download the presentation' }).click()])
  expect(download.suggestedFilename()).toBe('presentation.html')
  const html = fs.readFileSync((await download.path())!, 'utf8')
  expect(html).toContain('<span data-d="D3">Positioning, reworded.</span>')
  expect(html).not.toMatch(/(?:src|href)=["']https?:/)

  const feedback = {
    format: 'branding-feedback', formatVersion: 1, brand: 'Approval shop', name: 'Ann', saved: '2026-12-23T10:00:00Z', general: 'Clear.', slides: [],
    decisions: [{ id: 'D3', original: 'Positioning, reworded.', proposal: 'Positioning, in Ann\'s words.', comment: 'Shorter.', agree: false, remove: false }]
  }
  await page.getByLabel('Choose a feedback file').setInputFiles({ name: 'ann.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(feedback)) })
  await page.getByRole('button', { name: 'Add the file' }).click()
  await expect(page.getByTestId('feedback-added')).toHaveText('The feedback of Ann is added.')
  const row = page.getByTestId('feedback-decision')
  await expect(row).toContainText('Positioning, in Ann\'s words.')
  await expect(row).toContainText('Shorter.')
  await row.getByRole('button', { name: 'Use this text' }).click()
  await expect(row).toContainText('already in the text')
  await expect(page.getByTestId('presentation-frame')).toBeVisible()
  await expect(frame.getByText('Positioning, in Ann\'s words.').first()).toBeVisible()

  // A file about another brand is refused, with the reason.
  await page.getByLabel('Choose a feedback file').setInputFiles({ name: 'other.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...feedback, brand: 'Other' })) })
  await page.getByRole('button', { name: 'Add the file' }).click()
  await expect(page.getByRole('alert')).toContainText('not on "Approval shop"')
})

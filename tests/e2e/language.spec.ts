import { expect, test } from './fixtures'
import { addDecision, serializeDoc, skeleton } from '../../server/interview/brand'

// A book in another language than the screen: the interview says so before the first question. Empty it changes at once;
// with decisions the owner first reads the translation beside the old text.
test('the language of a brand book changes at once while it is empty, and by a translation the owner accepts after that', async ({ page }) => {
  await page.goto('/projects')
  await page.getByLabel('Name of the project').fill('Language shop')
  await page.getByRole('button', { name: 'Create the project' }).click()
  await page.getByRole('heading', { name: 'Language shop', level: 1 }).waitFor()
  const projectId = new URL(page.url()).pathname.split('/').pop()!
  const markdown = async () => (await page.request.get(`/api/projects/${projectId}/brand.md`)).text()

  await page.goto(`/nl/projects/${projectId}/interview`)
  const differs = page.getByTestId('language-differs')
  await expect(differs).toContainText('De vragen en het merkboek zijn in het Engels. Je scherm staat in het Nederlands.')
  await differs.getByRole('button', { name: 'De taal wijzigen' }).click()
  await expect(differs.getByRole('radio', { name: 'Nederlands' })).toBeChecked()
  await differs.getByRole('button', { name: 'De taal wijzigen' }).click()
  await expect(differs).toHaveCount(0)
  expect(await markdown()).toMatch(/^language: nl$/m)

  const doc = skeleton('Language shop', 'nl')
  addDecision(doc, 'Purpose', 'Wij bellen binnen 2 uur terug.', 1)
  addDecision(doc, 'Core message', 'Vandaag nog hersteld.', 2)
  expect((await page.request.post(`/api/projects/${projectId}/brand`, { data: { text: serializeDoc(doc), replace: true } })).ok()).toBe(true)

  await page.goto(`/projects/${projectId}/brand`)
  await expect(page.getByTestId('book-facts')).toHaveText('Status draft, version 1, in Dutch.')
  const panel = page.getByTestId('book-language')
  await panel.getByRole('button', { name: 'Change the language' }).click()
  await panel.getByRole('button', { name: 'Translate the decisions' }).click()
  await expect(panel.getByTestId('translated')).toHaveCount(2)
  await expect(panel.getByTestId('translated').first()).toContainText('Wij bellen binnen 2 uur terug.')
  expect(await markdown()).toMatch(/^language: nl$/m)

  await panel.getByRole('textbox', { name: 'Translation of D1' }).fill('We call back within 2 hours.')
  await panel.getByRole('textbox', { name: 'Translation of D2' }).fill('')
  await expect(panel.getByRole('button', { name: 'Accept the translation' })).toBeDisabled()
  await panel.getByRole('textbox', { name: 'Translation of D2' }).fill('Repaired today.')
  await panel.getByRole('button', { name: 'Accept the translation' }).click()
  await expect(page.getByTestId('book-facts')).toHaveText('Status draft, version 1, in English.')
  const book = await markdown()
  expect(book).toMatch(/^language: en$/m)
  expect(book).toContain('- D1 [draft] We call back within 2 hours.')
  expect(book).toContain('- D2 [draft] Repaired today.')

  // A book that changed in the meantime is not overwritten.
  const late = await page.request.put(`/api/projects/${projectId}/language`, { data: { language: 'nl', lines: [{ n: 1, was: 'Old.', text: 'Oud.' }, { n: 2, was: 'Repaired today.', text: 'Nu.' }] } })
  expect(late.status()).toBe(409)
  expect(await markdown()).toBe(book)
})

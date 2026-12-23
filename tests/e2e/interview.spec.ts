import { expect, test } from '@playwright/test'

test('the owner accepts the recommended answer and gets a draft decision', async ({ page }) => {
  await page.goto('/spike')
  await page.getByRole('button', { name: 'Start the interview' }).click()
  const card = page.getByTestId('question-card')
  await expect(card.getByRole('heading', { name: 'Why does the company exist?' })).toBeVisible()
  await card.getByRole('button', { name: 'Accept recommendation' }).click()
  await expect(page.getByTestId('agent-said')).toHaveText('Written down as a draft decision.')
  const decision = page.getByTestId('decision')
  await expect(decision).toHaveCount(1)
  await expect(decision).toContainText('It repairs bicycles that can still be saved instead of replacing them.')
  await expect(decision).toContainText('draft')
  await expect(card).toHaveCount(0)
})

test('the owner edits the answer first, and the edit is what gets written down', async ({ page }) => {
  await page.goto('/spike')
  await page.getByRole('button', { name: 'Start the interview' }).click()
  const card = page.getByTestId('question-card')
  await card.getByRole('button', { name: 'Edit' }).click()
  await card.getByRole('textbox', { name: 'Your answer' }).fill('We fix bikes within two working days.')
  await card.getByRole('button', { name: 'Use my answer' }).click()
  await expect(page.getByTestId('decision')).toContainText('We fix bikes within two working days.')
})

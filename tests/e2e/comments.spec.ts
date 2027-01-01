import { expect, test } from './fixtures'
import { addDecision, serializeDoc, skeleton } from '../../server/interview/brand'

// Comments at the decisions of the brand book, as the owner: a proposal is taken over through the ordinary edit field.
// What a collaborator and the administrator may do is in tests/unit/comments.test.ts and in the verify journey.
test('a proposal at a decision is taken over, and its comment closes itself', async ({ page }) => {
  const doc = skeleton('Comment shop', 'en')
  addDecision(doc, 'Purpose', 'We repair bikes.', 1)
  await page.goto('/projects')
  await page.getByLabel('Name of the project').fill('Comment shop')
  await page.getByRole('button', { name: 'Create the project' }).click()
  await page.getByRole('heading', { name: 'Comment shop', level: 1 }).waitFor()
  const projectId = new URL(page.url()).pathname.split('/').pop()!
  const imported = await page.request.post(`/api/projects/${projectId}/brand`, { data: { text: serializeDoc(doc), replace: true } })
  expect(imported.ok(), await imported.text()).toBe(true)

  await page.goto(`/projects/${projectId}/brand`)
  const decision = page.getByTestId('section-purpose').getByTestId('decision').first()
  await decision.getByRole('button', { name: 'Comment on D1' }).click()
  await page.getByLabel('Another text for this decision').check()
  await expect(page.getByLabel('Your text for this decision')).toHaveValue('We repair bikes.')
  await page.getByLabel('Your text for this decision').fill('We keep Ghent cycling.')
  await page.getByRole('button', { name: 'Place the proposal' }).click()

  // It is counted in the rail and beside "approve", and it is not new for who wrote it.
  await expect(page.getByTestId('rail-comments')).toHaveText('1 open comment')
  await expect(page.getByTestId('open-comments')).toContainText('You can approve while comments are open.')

  await decision.getByRole('button', { name: 'Use this text' }).click()
  await expect(decision.getByRole('textbox', { name: 'Edit' })).toHaveValue('We keep Ghent cycling.')
  await decision.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByTestId('taking')).toHaveCount(0)
  await decision.getByText('1 closed comment').click()
  await expect(decision.getByTestId('taken')).toBeVisible()
  await expect(page.getByTestId('rail-comments')).toHaveCount(0)
  const exported = await (await page.request.get(`/api/projects/${projectId}/brand.md`)).text()
  expect(exported).toMatch(/^- D1 \[draft\] We keep Ghent cycling\.$/m)
  expect(exported).not.toContain('Comment on')
})

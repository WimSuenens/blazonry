import { expect, test } from './fixtures'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { COLLABORATOR_STATE } from './authenticator'

// What the owner tells Blazonry before the interview, and what the interview does with it. A project of its own.
test.describe.configure({ mode: 'serial' })

const card = (page: import('@playwright/test').Page) => page.getByTestId('question-card')
let site: http.Server
let siteUrl: string

test.beforeAll(async () => {
  site = http.createServer((_req, res) => {
    res.setHeader('content-type', 'text/html; charset=utf-8')
    res.end('<html><head><title>Wheel &amp; Spoke</title><meta name="description" content="Bicycle repair in Ghent since 1998."></head><body><h1>Repairs</h1><p>Two workshops.</p><script>x()</script></body></html>')
  })
  await new Promise<void>(resolve => site.listen(0, '127.0.0.1', resolve))
  siteUrl = `http://127.0.0.1:${(site.address() as AddressInfo).port}/`
})
test.afterAll(() => site.close())

test('without context the first question is open: no recommendation, an answer box, and a way to add context', async ({ page }) => {
  await page.goto('/projects')
  await page.getByLabel('Name of the project').fill('Context shop')
  await page.getByRole('button', { name: 'Create the project' }).click()
  await page.getByRole('heading', { name: 'Context shop', level: 1 }).waitFor()
  await page.getByRole('link', { name: 'Start the interview' }).click()
  await expect(page.getByTestId('no-context')).toContainText('You have not told us about the company yet.')
  await page.getByRole('button', { name: 'Start the interview' }).click()
  await expect(card(page).getByRole('heading', { name: 'Who buys?' })).toBeVisible()
  await expect(card(page).getByTestId('recommended')).toHaveCount(0)
  await expect(card(page).getByRole('button', { name: 'Next' })).toBeDisabled()
  await card(page).getByRole('textbox', { name: 'Your answer' }).fill('City cyclists in Ghent who ride daily.')
  await expect(card(page).getByRole('button', { name: 'Next' })).toBeEnabled()
})

test('the owner adds a description and a website, edits what is read, and removes a source', async ({ page }) => {
  await page.goto('/projects')
  await page.getByRole('link', { name: 'Context shop' }).click()
  await page.getByRole('navigation', { name: 'Your route' }).getByRole('link', { name: 'Tell' }).click()
  await expect(page.getByTestId('context-empty')).toBeVisible()

  // Where the owner stands, kept after a reload.
  await expect(page.getByRole('button', { name: 'Save your answers' })).toBeDisabled()
  await page.getByLabel('What do customers recognise you by?').fill('The orange van.')
  await page.getByRole('button', { name: 'Save your answers' }).click()
  await expect(page.getByTestId('start-saved')).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('What do customers recognise you by?')).toHaveValue('The orange van.')

  await page.getByLabel('Your description').fill('We repair bicycles in Ghent for people who ride daily.')
  await page.getByRole('button', { name: 'Add the description' }).click()
  await expect(page.getByTestId('context-source')).toHaveCount(1)

  await page.getByLabel('Web address').fill(siteUrl)
  await page.getByRole('button', { name: 'Read the website' }).click()
  const read = page.getByTestId('context-source').filter({ hasText: 'Wheel & Spoke' })
  await expect(read).toBeVisible()
  await expect(read.getByTestId('context-extract')).toHaveValue(/Bicycle repair in Ghent since 1998\./)
  await expect(read.getByTestId('context-extract')).not.toHaveValue(/x\(\)/)

  await read.getByTestId('context-extract').fill('Two workshops in Ghent, open since 1998.')
  await read.getByRole('button', { name: 'Save' }).click()
  await expect(read.getByTestId('context-saved')).toBeVisible()

  await page.reload()
  await expect(page.getByTestId('context-source').filter({ hasText: 'Wheel & Spoke' }).getByTestId('context-extract')).toHaveValue('Two workshops in Ghent, open since 1998.')
  await page.getByTestId('context-source').filter({ hasText: 'Wheel & Spoke' }).getByRole('button', { name: 'Remove' }).click()
  await expect(page.getByTestId('context-source')).toHaveCount(1)
})

test('a bad address is refused in plain words and nothing is added', async ({ page }) => {
  await page.goto('/projects')
  await page.getByRole('link', { name: 'Context shop' }).click()
  await page.getByRole('navigation', { name: 'Your route' }).getByRole('link', { name: 'Tell' }).click()
  await page.getByLabel('Web address').fill('ftp://example.org/')
  await page.getByRole('button', { name: 'Read the website' }).click()
  await expect(page.getByRole('alert')).toContainText('That is not a web address.')
  await expect(page.getByTestId('context-source')).toHaveCount(1)
})

test('the interview knows there is context; only the owner changes it', async ({ page, browser }) => {
  await page.goto('/projects')
  await page.getByRole('link', { name: 'Context shop' }).click()
  await page.waitForURL(url => /^\/projects\/[\w-]+$/.test(url.pathname))
  const projectId = new URL(page.url()).pathname.split('/').pop()
  const state = await (await page.request.get(`/api/projects/${projectId}/interview`)).json()
  expect(state.hasContext, JSON.stringify(state)).toBe(true)

  // Someone who is not signed in gets nothing; a collaborator of another project does not even see this one.
  const visitor = await browser.newContext({ storageState: { cookies: [], origins: [] } })
  expect((await visitor.request.post(`/api/projects/${projectId}/context`, { data: { kind: 'text', text: 'x' } })).status()).toBe(401)
  await visitor.close()
  const cas = await browser.newContext({ storageState: COLLABORATOR_STATE })
  expect((await cas.request.get(`/api/projects/${projectId}/context`)).status()).toBe(404)
  expect((await cas.request.post(`/api/projects/${projectId}/context`, { data: { kind: 'text', text: 'x' } })).status()).toBe(403)
  await cas.close()
})

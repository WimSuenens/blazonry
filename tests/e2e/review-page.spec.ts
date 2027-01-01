import { expect, test } from './fixtures'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { addDecision, serializeDoc, setList, skeleton } from '../../server/interview/brand'

// A page of a website by its address, held next to the brand book. The rules are in tests/unit/web-page.test.ts.
let site: http.Server
let address: string
test.beforeAll(async () => {
  site = http.createServer((req, res) => {
    const css = req.url === '/site.css'
    res.setHeader('content-type', css ? 'text/css' : 'text/html; charset=utf-8')
    res.end(css ? 'body{color:#1D1B16}.lead{color:hsl(300 100% 50%)}.unused{color:#00FF00}' : `<html lang="en"><head><title>Wheel</title><link rel="stylesheet" href="/site.css"></head><body><p class="lead">${'We repair bikes in Ghent. '.repeat(6)}</p></body></html>`)
  })
  await new Promise<void>(resolve => site.listen(0, '127.0.0.1', resolve))
  address = `http://127.0.0.1:${(site.address() as AddressInfo).port}/`
})
test.afterAll(() => site.close())

test('a web page is reviewed by its address, and its colours are shown', async ({ page }) => {
  const doc = skeleton('Page shop', 'en')
  addDecision(doc, 'Colour', 'Ink on paper.', 1)
  setList(doc, 'colours', [{ role: 'background', name: 'Paper', hex: '#F6F1E7' }, { role: 'text', name: 'Ink', hex: '#1D1B16' }, { role: 'primary', name: 'Rust', hex: '#9C3D1B' }])
  await page.goto('/projects')
  await page.getByLabel('Name of the project').fill('Page shop')
  await page.getByRole('button', { name: 'Create the project' }).click()
  await page.getByRole('heading', { name: 'Page shop', level: 1 }).waitFor()
  const projectId = new URL(page.url()).pathname.split('/').pop()!
  const imported = await page.request.post(`/api/projects/${projectId}/brand`, { data: { text: serializeDoc(doc), replace: true } })
  expect(imported.ok(), await imported.text()).toBe(true)

  await page.goto(`/projects/${projectId}/review`)
  await page.getByLabel('A web page').check()
  await page.getByLabel('Address of the page').fill(address)
  await page.getByRole('button', { name: 'Review the page' }).click()
  await expect(page.getByTestId('review-page')).toContainText(address)
  await expect(page.getByTestId('review-note').first()).toContainText('1 of 1 style sheets were read.')
  const swatch = page.getByTestId('review-swatch')
  await expect(swatch).toHaveCount(1)
  await expect(swatch.getByRole('img')).toHaveCSS('background-color', 'rgb(255, 0, 255)')
  await expect(page.getByRole('button', { name: 'Review again' })).toBeEnabled()
})

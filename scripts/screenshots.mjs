// Photographs the components in demo mode (route /demo/<name>) in every language for the marketing page.
//   pnpm screenshots            builds, starts the server on a free port, writes public/screens/<locale>/<name>.png
//   pnpm screenshots --no-build reuses .output
// Also writes app/assets/screens.json (the size of each picture in CSS pixels, so the page reserves its space).
import { chromium } from '@playwright/test'
import { execSync, spawn } from 'node:child_process'
import fs from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const LOCALES = ['en', 'nl', 'fr']
const DEMOS = ['question-card', 'decision-list', 'palette-card']

if (!process.argv.includes('--no-build')) execSync('pnpm build', { cwd: root, stdio: 'inherit' })

const port = await new Promise((resolve) => {
  const server = net.createServer()
  server.listen(0, () => {
    const { port } = server.address()
    server.close(() => resolve(port))
  })
})
const server = spawn('node', ['.output/server/index.mjs'], { cwd: root, env: { ...process.env, PORT: String(port), BLAZONRY_MODEL: '' }, stdio: 'ignore' })
const base = `http://localhost:${port}`

try {
  for (let i = 0; ; i++) {
    if (await fetch(base).then(r => r.ok, () => false)) break
    if (i > 100) throw new Error('the server did not start')
    await new Promise(r => setTimeout(r, 200))
  }
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 800, height: 900 }, deviceScaleFactor: 2 })
  const sizes = {}
  for (const locale of LOCALES) {
    fs.mkdirSync(path.join(root, 'public/screens', locale), { recursive: true })
    sizes[locale] = {}
    for (const name of DEMOS) {
      await page.goto(`${base}${locale === 'en' ? '' : `/${locale}`}/demo/${name}`)
      await page.evaluate(() => document.fonts.ready)
      const frame = page.locator('[data-demo]')
      await frame.waitFor()
      const box = await frame.boundingBox()
      await frame.screenshot({ path: path.join(root, 'public/screens', locale, `${name}.png`) })
      sizes[locale][name] = { width: Math.round(box.width), height: Math.round(box.height) }
    }
  }
  await browser.close()
  fs.writeFileSync(path.join(root, 'app/assets/screens.json'), `${JSON.stringify(sizes, null, 2)}\n`)
  console.log(`photographed ${LOCALES.length * DEMOS.length} pictures`)
} finally {
  server.kill()
}

import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

// The brand decides the icons (branding/brand.md, D38 and the `icons` item); the app follows it. Nuxt UI draws its own
// icons from Lucide, drawn with 2 px, so every one of its icons is mapped to the brand's set in app/app.config.ts.
const root = path.resolve(__dirname, '../..')
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8')

const brand = read('branding/brand.md')
const front = brand.slice(brand.indexOf('icons:'), brand.indexOf('\n---', brand.indexOf('icons:')))
const item = (key: string) => new RegExp(`^\\s+(?:- )?${key}: (.+)$`, 'm').exec(front)?.[1]?.trim()
const SET = item('set')!
const PREFIX = SET.toLowerCase()
const STROKE = Number(item('stroke'))
const set = JSON.parse(read(`node_modules/@iconify-json/${PREFIX}/icons.json`)) as { icons: Record<string, { body: string }> }

const files = (dir: string): string[] => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) => {
  const rel = path.join(dir, e.name)
  if (e.isDirectory()) return e.name === 'assets' ? [] : files(rel)
  return /\.(vue|ts)$/.test(e.name) ? [rel] : []
})

describe('icons', () => {
  it('brand.md names a set, an open licence, and a stroke', () => {
    expect(SET).toBe('Heroicons')
    expect(item('licence')).toBe('open')
    expect(STROKE).toBe(1.5)
  })

  it('every icon the app names is in the brand\'s set (an allowed brand mark aside)', () => {
    const found: string[] = []
    for (const file of [...files('app'), 'app/app.config.ts', 'nuxt.config.ts']) {
      const text = read(file)
      for (const m of text.matchAll(/\bi-([a-z0-9]+)-([a-z0-9][a-z0-9-]*)/g)) found.push(`${m[1]}:${m[2]} (${file})`)
      for (const m of text.matchAll(/(?:name|icon)=["']([a-z0-9]+):([a-z0-9-]+)["']/g)) found.push(`${m[1]}:${m[2]} (${file})`)
    }
    expect(found.length).toBeGreaterThan(30)
    const outside = found.filter(f => !f.startsWith(`${PREFIX}:`))
    expect(outside).toEqual([])
    for (const f of found) expect(set.icons, f).toHaveProperty(f.split(' ')[0]!.split(':')[1]!)
  })

  it('draws every icon of the set with the stroke brand.md names', () => {
    const named = [...new Set(read('app/app.config.ts').match(new RegExp(`i-${PREFIX}-[a-z0-9-]+`, 'g')))].map(n => n.slice(`i-${PREFIX}-`.length))
    for (const name of named) {
      const widths = [...set.icons[name]!.body.matchAll(/stroke-width="([\d.]+)"/g)].map(m => Number(m[1]))
      expect(widths.length, name).toBeGreaterThan(0)
      expect(new Set(widths), name).toEqual(new Set([STROKE]))
    }
  })

  it('maps every icon that Nuxt UI itself can draw, so none falls back to Lucide', () => {
    const shared = path.join(root, 'node_modules/@nuxt/ui/dist/shared')
    const source = fs.readdirSync(shared).map(f => fs.readFileSync(path.join(shared, f), 'utf8')).find(t => /^\s+arrowDown: "i-lucide-/m.test(t))!
    const defaults = [...source.matchAll(/^\s{2}([a-zA-Z]+): "i-lucide-[a-z0-9-]+",?$/gm)].map(m => m[1]!)
    expect(defaults.length).toBeGreaterThan(40)
    const config = read('app/app.config.ts')
    expect(defaults.filter(key => !new RegExp(`^\\s+${key}: 'i-${PREFIX}-`, 'm').test(config))).toEqual([])
    expect(config).not.toContain('i-lucide')
  })

  it('keeps the licence text of the set with the repository', () => {
    expect(fs.existsSync(path.join(root, 'branding/assets/icons/LICENSE-heroicons.txt'))).toBe(true)
    expect(read('THIRD-PARTY-NOTICES.md')).toContain('Heroicons')
    expect(read('THIRD-PARTY-NOTICES.md')).toContain('MIT License')
  })
})

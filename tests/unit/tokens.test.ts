import fs from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseDoc, serializeDoc } from '../../server/interview/brand'
import { tokens, tokensCss } from '../../server/presentation/tokens'
import { fullBook, withIcons } from './book-fixture'
import { loadPlugin, pluginScripts } from './plugin'

const own = fs.readFileSync('branding/brand.md', 'utf8')
const scripts = pluginScripts(['tokens.mjs', 'brand.mjs'])

describe('tokens', () => {
  it('holds the colours, the fonts and the icon measures of the book', () => {
    const t = tokens(withIcons(fullBook('en', true))) as { color: Record<string, unknown>, font: { heading: { $value: unknown } }, icon: { stroke: { $value: unknown } }, $extensions: Record<string, unknown> }
    expect(t.color.primary).toMatchObject({ $type: 'color', $description: 'Rust', $value: { hex: '#9c3d1b', colorSpace: 'srgb', alpha: 1 } })
    expect(t.font.heading.$value).toEqual(['Fraunces', 'serif'])
    expect(t.icon.stroke.$value).toEqual({ value: 1.5, unit: 'px' })
    expect(t.$extensions['io.github.wimsuenens.branding']).toMatchObject({ name: 'Bike shop', version: 1, status: 'approved' })
  })

  it('writes the same values as custom properties', () => {
    const css = tokensCss(withIcons(fullBook('en', true)))
    expect(css).toContain('--color-primary: #9c3d1b;')
    expect(css).toContain('--font-heading: "Fraunces", serif;')
    expect(css).toContain('--icon-stroke: 1.5px;')
    expect(css.startsWith('/* Generated from branding/brand.md (Bike shop, version 1, approved)')).toBe(true)
  })

  it('leaves out what the book does not have', () => {
    const t = tokens(parseDoc('---\nformat: 1\nstatus: draft\nversion: 1\nlanguage: en\nname: X\n---\n').doc) as Record<string, unknown>
    expect(Object.keys(t)).toEqual(['$description', '$extensions'])
  })

  it.skipIf(!scripts)('is the file of the plugin, for the real book and for a made one', async () => {
    const plugin = await loadPlugin(scripts!, 'tokens.mjs')
    const { parseBrand } = await loadPlugin(scripts!, 'brand.mjs')
    for (const text of [own, serializeDoc(withIcons(fullBook('nl', false)))]) {
      expect(tokens(parseDoc(text).doc)).toEqual(plugin.tokens(parseBrand(text).brand))
    }
  })
})

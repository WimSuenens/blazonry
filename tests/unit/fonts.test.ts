import fs from 'node:fs'
import { describe, expect, it } from 'vitest'
import { LARGE, embedFonts, fontFace, fontTypeOf, prepareFont, readTables, toWoff2, weightOf } from '../../server/presentation/fonts'
import { loadPlugin, pluginScripts } from './plugin'

const ttf = fs.readFileSync('branding/assets/fonts/Fraunces-Variable.ttf')
const scripts = pluginScripts(['embed-fonts.mjs', 'brand.mjs'])

describe('fonts', () => {
  it('knows a font by its first bytes, not by its name', () => {
    expect(fontTypeOf(ttf)).toBe('ttf')
    expect(fontTypeOf(Buffer.from('OTTO' + '\0'.repeat(20), 'latin1'))).toBe('otf')
    expect(fontTypeOf(Buffer.from('wOF2' + '\0'.repeat(20), 'latin1'))).toBe('woff2')
    expect(fontTypeOf(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBeNull()
    expect(() => prepareFont(Buffer.from('not a font at all, just some text'))).toThrow(/not a font/)
  })

  it('wraps a ttf into a woff2 that keeps every table, and reads the weight axis', () => {
    const woff2 = toWoff2(ttf)
    expect(woff2.toString('latin1', 0, 4)).toBe('wOF2')
    expect(woff2.readUInt16BE(12)).toBe(readTables(ttf).tables.length)
    expect(woff2.length).toBeLessThan(ttf.length)
    expect(weightOf(ttf)).toEqual([100, 900])
  }, 60_000)

  it('uses a woff2 as it is', () => {
    const woff2 = toWoff2(ttf)
    expect(prepareFont(woff2).woff2).toBe(woff2)
  }, 60_000)

  it('embeds an open font that has a file and a licence text, and says why not for the others', () => {
    const font = { woff2: Buffer.from('wOF2fake'), weight: [100, 900] as [number, number], licenceText: 'The licence text of this font, in full.' }
    const result = embedFonts([
      { role: 'heading', family: 'Fraunces', licence: 'open' }, { role: 'body', family: 'Inter', licence: 'open' },
      { role: 'mono', family: 'Mono', licence: 'licensed' }, { role: 'ui', family: 'system-ui', licence: 'system' }, { role: 'x', family: 'NoText', licence: 'open' }
    ], role => role === 'heading' ? font : role === 'x' ? { ...font, licenceText: undefined } : undefined)
    expect(result.notes.map(n => [n.family, n.embedded, n.why])).toEqual([
      ['Fraunces', true, undefined], ['Inter', false, 'no font file was added'], ['Mono', false, 'licensed fonts are never embedded'],
      ['system-ui', false, 'a system font needs no file'], ['NoText', false, 'no licence text was added with the font file']
    ])
    expect(result.css).toBe(fontFace('Fraunces', font.woff2, [100, 900]))
    expect(result.css).toContain('font-weight: 100 900')
    expect(LARGE).toBe(200_000)
  })

  it.skipIf(!scripts)('wraps the same bytes as the plugin does', async () => {
    const plugin = await loadPlugin(scripts!, 'embed-fonts.mjs')
    expect(toWoff2(ttf).equals(plugin.toWoff2(ttf))).toBe(true)
    expect(weightOf(ttf)).toEqual(plugin.weightOf(ttf))
    expect(fontFace('Fraunces', Buffer.from('x'), [100, 900])).toBe(plugin.fontFace('Fraunces', Buffer.from('x'), [100, 900]))
  }, 120_000)
})

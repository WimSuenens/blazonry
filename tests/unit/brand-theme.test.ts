import fs from 'node:fs'
import { describe, expect, it } from 'vitest'
import { contrastRatio, shownRatio } from '../../app/utils/contrast'

const tokens = JSON.parse(fs.readFileSync('branding/brand.tokens.json', 'utf8'))
const hex = (role: string): string => tokens.color[role].$value.hex

// The same mix main.css makes with color-mix(in srgb, <a> <share>%, <b>).
function mix(a: string, share: number, b: string): string {
  const channels = (h: string) => [1, 3, 5].map(i => Number.parseInt(h.slice(i, i + 2), 16))
  const [ca, cb] = [channels(a), channels(b)] as [number[], number[]]
  return `#${ca.map((c, i) => Math.round(c * share + cb[i]! * (1 - share)).toString(16).padStart(2, '0')).join('')}`
}

describe('contrast of the colour pairs the app is styled with', () => {
  it('matches the ratios measured for brand.md', () => {
    expect(shownRatio(contrastRatio(hex('text'), hex('background')))).toBe('15.33:1')
    expect(shownRatio(contrastRatio(hex('primary'), hex('background')))).toBe('9.97:1')
    expect(shownRatio(contrastRatio(hex('secondary'), hex('text')))).toBe('7.09:1')
    expect(shownRatio(contrastRatio(hex('secondary'), hex('primary')))).toBe('4.61:1')
  })

  it('keeps body text at 4.5:1 or more, in every shade of text the theme uses', () => {
    for (const share of [1, 0.85, 0.78, 0.66]) {
      expect(contrastRatio(mix(hex('text'), share, hex('background')), hex('background'))).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('keeps the main button (Argent on Azure) and error text (Gules on Argent) readable', () => {
    expect(contrastRatio(hex('background'), hex('primary'))).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(hex('highlight'), hex('background'))).toBeGreaterThanOrEqual(4.5)
  })

  it('never puts a colour on a colour or a metal on a metal where the theme pairs them (D28)', () => {
    // Pairs the stylesheet and the pages use as text on a ground. Or is a metal, Argent too.
    const allowed: [string, string][] = [['text', 'background'], ['primary', 'background'], ['highlight', 'background'], ['background', 'text'], ['background', 'primary'], ['secondary', 'text'], ['secondary', 'primary']]
    const metals = new Set(['background', 'secondary'])
    for (const [on, ground] of allowed) expect(metals.has(on), `${on} on ${ground}`).not.toBe(metals.has(ground))
  })
})

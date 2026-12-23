import fs from 'node:fs'
import { describe, expect, it } from 'vitest'
// @ts-expect-error the generator is a plain Node script
import { tokensToCss } from '../../scripts/tokens-to-css.mjs'

describe('tokens.css', () => {
  it('is what the generator makes from branding/brand.tokens.json', () => {
    const tokens = JSON.parse(fs.readFileSync('branding/brand.tokens.json', 'utf8'))
    expect(fs.readFileSync('app/assets/css/tokens.css', 'utf8')).toBe(tokensToCss(tokens))
  })

  it('carries every colour and font role of the tokens', () => {
    const css = fs.readFileSync('app/assets/css/tokens.css', 'utf8')
    for (const role of ['background', 'text', 'primary', 'secondary', 'highlight']) expect(css).toContain(`--brand-${role}:`)
    for (const role of ['heading', 'body']) expect(css).toContain(`--brand-font-${role}:`)
  })

  it('makes a font stack from [family, generic family], and keeps the role stack for a family alone', () => {
    const font = (heading: string | string[]) => tokensToCss({ font: { heading: { $value: heading }, body: { $value: 'Inter' } } })
    expect(font(['Fraunces', 'serif'])).toContain('--brand-font-heading: "Fraunces", Georgia, "Times New Roman", serif;')
    expect(font('Fraunces')).toContain('--brand-font-heading: "Fraunces", Georgia, "Times New Roman", serif;')
    expect(font(['Fira Code', 'monospace'])).toContain('--brand-font-heading: "Fira Code", ui-monospace')
  })
})

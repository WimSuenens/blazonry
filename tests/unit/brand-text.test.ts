import { describe, expect, it } from 'vitest'
import { colourParts, unescaped } from '../../app/utils/brand-text'

describe('a line of the brand book on screen', () => {
  it('shows each colour and keeps it beside its name', () => {
    expect(colourParts('Background Sawdust #F4EFE6, text #2b1d14.')).toEqual([
      { text: 'Background Sawdust\u00A0' }, { text: '#F4EFE6', hex: '#F4EFE6' },
      { text: ', text\u00A0' }, { text: '#2b1d14', hex: '#2b1d14' }, { text: '.' }
    ])
  })

  it('leaves what is not a colour', () => {
    for (const text of ['No colour here.', 'Order #1234567', 'See #section']) expect(colourParts(text)).toEqual([{ text }])
  })

  it('has no backslash before a quotation mark, and keeps the others', () => {
    expect(unescaped('with \\"we\\" and \\\\"you\\\\"')).toBe('with "we" and "you"')
    expect(unescaped('C:\\logo and "plain"')).toBe('C:\\logo and "plain"')
  })
})

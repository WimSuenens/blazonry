import fs from 'node:fs'
import { describe, expect, it } from 'vitest'
import { NotApproved, renderGuide } from '../../server/presentation/guide'
import { addDecision, approveDecisions, editDecision, parseDoc, serializeDoc } from '../../server/interview/brand'
import { fullBook, withIcons } from './book-fixture'
import { loadPlugin, pluginScripts } from './plugin'

const own = fs.readFileSync('branding/brand.md', 'utf8')
const scripts = pluginScripts(['check-showcase.mjs', 'brand.mjs'])

describe('the style guide', () => {
  it('is made only from an approved book, and names the drafts when it is not', () => {
    const draft = fullBook('en', false)
    approveDecisions(draft, [1, 2, 3])
    try {
      renderGuide(draft)
      expect.unreachable()
    } catch (error) {
      expect(error).toBeInstanceOf(NotApproved)
      expect((error as NotApproved).drafts).toEqual([4, 5, 6, 7, 8, 9, 10, 11, 12])
    }
  })

  it('has the nine sections in order, the version on the root, and every decision word for word', () => {
    const html = renderGuide(fullBook('en', true))
    expect(html).toContain('data-brand-version="1" data-brand-status="approved"')
    const ids = [...html.matchAll(/<section class="part" id="(\w+)"/g)].map(m => m[1])
    expect(ids).toEqual(['essence', 'voice', 'logo', 'colour', 'type', 'imagery', 'applications', 'checklist', 'governance'])
    expect(html).toContain('We repair bikes that can be saved &amp; keep them on the road.')
    expect((html.match(/data-decision="D\d+"/g) ?? []).length).toBe(12)
  })

  it('gives each colour its values with a copy button, and the contrast of every pair', () => {
    const html = renderGuide(fullBook('en', true))
    expect(html).toContain('data-copy="#9C3D1B"')
    expect(html).toContain('RGB 156, 61, 27')
    expect((html.match(/<tr><td>/g) ?? []).length).toBe(6)
    expect(html).toContain('Not a text pair, decoration only')
  })

  it('sets each specimen in its own family: the quotes of the font name do not end the attribute', () => {
    const html = renderGuide(fullBook('en', true))
    expect(html).toContain('style="font-family:&quot;Fraunces&quot;, serif, system-ui, sans-serif"')
  })

  it('says what the icons are when the book has a set, and how a change is made', () => {
    const html = renderGuide(withIcons(fullBook('en', true)))
    expect(html).toContain('Stroke: 1.5 px.')
    expect(html).toContain('Icons: Heroicons, open, https://github.com/tailwindlabs/heroicons')
    expect(html).toContain('never by hand in this file')
  })

  it('lists the changes after a new version', () => {
    const doc = fullBook('en', true)
    editDecision(doc, 3, 'City cyclists, reworded.', 'Clearer.')
    approveDecisions(doc, 'all')
    expect(renderGuide(doc)).toContain('D3 changed: Clearer.')
  })

  it('speaks Dutch and French', () => {
    expect(renderGuide(fullBook('nl', true))).toContain('Is dit op merk?')
    expect(renderGuide(fullBook('fr', true))).toContain('Est-ce conforme à la marque\u00A0?')
  })

  it.skipIf(!scripts)('passes the checker of the branding plugin, in every language and for the real book', async () => {
    const { checkShowcase } = await loadPlugin(scripts!, 'check-showcase.mjs')
    for (const language of ['en', 'nl', 'fr'] as const) {
      const doc = withIcons(fullBook(language, true))
      expect(checkShowcase(renderGuide(doc), serializeDoc(doc), { guide: true }), language).toEqual([])
    }
    const doc = fullBook('en', true)
    addDecision(doc, 'Rules', 'A second rule.', 40)
    approveDecisions(doc, 'all')
    expect(checkShowcase(renderGuide(doc), serializeDoc(doc), { guide: true })).toEqual([])
    expect(checkShowcase(renderGuide(parseDoc(own).doc), own, { guide: true })).toEqual([])
  })
})

import { typeset } from '../../server/interview/typeset'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'
import { contrastRatio, shownRatio } from '../../app/utils/contrast'
import { addDecision, approveDecisions, parseDoc, serializeDoc, setList, setScalar, skeleton } from '../../server/interview/brand'
import { FRENCH_LAYER, layerLabelsFor } from '../../server/presentation/labels'
import { layerLabels, layerScript, layerStyle } from '../../server/presentation/review-layer.generated'
import { renderPresentation } from '../../server/presentation/render'

const own = fs.readFileSync('branding/brand.md', 'utf8')

// The checker and the layer belong to the branding plugin. When it is installed, its own checker judges our output.
function pluginScripts(): string | null {
  const root = path.join(os.homedir(), '.claude/plugins/cache/wimsuenens/branding')
  if (!fs.existsSync(root)) return null
  const found = fs.readdirSync(root).map(d => path.join(root, d, 'scripts')).filter(d => fs.existsSync(path.join(d, 'check-showcase.mjs')) && fs.existsSync(path.join(d, 'review-layer.js')))
  found.sort((a, b) => fs.statSync(path.join(b, 'review-layer.js')).mtimeMs - fs.statSync(path.join(a, 'review-layer.js')).mtimeMs)
  return found[0] ?? null
}
const scripts = pluginScripts()
const plugin = scripts ? await import(pathToFileURL(path.join(scripts, 'check-showcase.mjs')).href) : null

function book(language: 'en' | 'nl' | 'fr', approved: boolean) {
  const doc = skeleton('Bike shop', language)
  const lines: [string, string][] = [
    ['Purpose', 'We repair bikes that can be saved & keep them on the road.'], ['Purpose', 'Success: 60% of customers come back <twice>.'],
    ['Audience', 'City cyclists in Ghent who ride every day.'], ['Positioning', 'The workshop that quotes the repair first.'],
    ['Personality and tone', 'Plain, warm, never more than 20 words a sentence.'], ['Core message', 'Repair first, then replace.'],
    ['Rules', 'No exclamation marks.'], ['Naming', 'Bike shop, always two words.'], ['Logo', 'A wordmark only.'],
    ['Colour', 'Ink on paper, rust for one action per page.'], ['Type', 'One serif for headings, one sans for text.'], ['Imagery', 'Real bikes, never stock.']
  ]
  lines.forEach(([section, text], i) => addDecision(doc, section, text, i + 1))
  setList(doc, 'colours', [{ role: 'background', name: 'Paper', hex: '#F6F1E7' }, { role: 'text', name: 'Ink', hex: '#1D1B16' }, { role: 'primary', name: 'Rust', hex: '#9C3D1B' }, { role: 'accent', name: 'Straw', hex: '#E3B02D' }])
  setList(doc, 'fonts', [{ role: 'heading', family: 'Fraunces', licence: 'open', fallback: 'serif' }, { role: 'body', family: 'Inter', licence: 'open', fallback: 'sans-serif' }])
  if (approved) approveDecisions(doc, 'all')
  return doc
}

describe('the presentation', () => {
  it('shows every decision word for word in its own span, once on a slide and once in the approval list', () => {
    const doc = book('en', false)
    const html = renderPresentation(doc)
    expect(html).toContain('<span data-d="D1">We repair bikes that can be saved &amp; keep them on the road.</span>')
    expect(html).toContain('<span data-d="D2">Success: 60% of customers come back &lt;twice&gt;.</span>')
    expect((html.match(/data-d="D3"/g) ?? []).length).toBe(2)
    expect(html).not.toContain('<twice>')
  })

  it('says draft until every decision is approved, then approved with the version', () => {
    expect(renderPresentation(book('en', false))).toContain('Draft, not yet approved')
    const html = renderPresentation(book('en', true))
    expect(html).toContain('Approved, version 1')
    expect(html).not.toContain('Draft, not yet approved')
  })

  it('speaks the language of the book, in the page and in the layer', () => {
    expect(renderPresentation(book('nl', false))).toContain('Concept, nog niet goedgekeurd')
    const fr = renderPresentation(book('fr', false))
    expect(fr).toContain('<html lang="fr">')
    expect(fr).toContain('Brouillon, pas encore approuvé')
    // With the spaces that must not break, in the page and in the words of the layer.
    expect(fr).toContain('«\u00A0Donner un retour\u00A0»')
    expect(fr).toContain('Continuer\u00A0?')
  })

  it('measures the contrast of every pair and says what it may be used for', () => {
    const html = renderPresentation(book('en', false))
    expect(html).toContain(shownRatio(contrastRatio('#F6F1E7', '#1D1B16')))
    expect(html).toContain(shownRatio(contrastRatio('#F6F1E7', '#E3B02D')))
    expect(html).toContain('Never text, decoration only')
    expect(html).toContain('Text at any size')
  })

  it('sets each specimen in its own family', () => {
    expect(renderPresentation(book('en', false))).toContain('style="font-family:&quot;Fraunces&quot;, serif, system-ui, sans-serif"')
  })

  it('is self-contained: no external resource, a print rule, a viewport and a skip link', () => {
    const html = renderPresentation(book('en', false))
    expect(html).not.toMatch(/(?:src|href)=["']https?:/)
    expect(html).not.toMatch(/url\(\s*["']?https?:/)
    expect(html).toContain('@media print')
    expect(html).toContain('name="viewport"')
    expect(html).toContain('class="skip"')
  })

  it('names the icon set of the book and the logo status when the book has them', () => {
    const html = renderPresentation(parseDoc(own).doc)
    expect(html).toContain('Icons: Heroicons, open, https://github.com/tailwindlabs/heroicons')
    expect(html).toMatch(/data-logo-status="(concept|final)"/)
  })

  it('a book without a decision still renders, and says so', () => {
    const html = renderPresentation(skeleton('Empty', 'en'))
    expect(html).toContain('No decision yet.')
    expect(html).toContain('0 decisions')
  })

  it.skipIf(!plugin)('passes the checker of the branding plugin, draft or approved, in every language and for the real book', () => {
    for (const language of ['en', 'nl', 'fr'] as const) {
      for (const approved of [false, true]) {
        const doc = book(language, approved)
        const problems = plugin!.checkShowcase(renderPresentation(doc), serializeDoc(doc))
        expect(problems, `${language} ${approved ? 'approved' : 'draft'}`).toEqual([])
      }
    }
    expect(plugin!.checkShowcase(renderPresentation(parseDoc(own).doc), own)).toEqual([])
    const doc = book('en', false)
    setScalar(doc, 'logo_status', 'concept')
    setList(doc, 'logo', [{ variant: 'primary', path: 'assets/logo.svg' }])
    expect(plugin!.checkShowcase(renderPresentation(doc), serializeDoc(doc))).toEqual([])
  })
})

describe('the feedback layer', () => {
  it('has a French label for every label the plugin has in English', () => {
    expect(Object.keys(FRENCH_LAYER).sort()).toEqual(Object.keys(layerLabels.en!).sort())
    expect(layerLabelsFor('fr')).toEqual(Object.fromEntries(Object.entries(FRENCH_LAYER).map(([key, text]) => [key, typeset(text)])))
  })

  it.skipIf(!scripts)('is the plugin\'s own layer, unchanged', async () => {
    const { LABELS } = await import(pathToFileURL(path.join(scripts!, 'feedback.mjs')).href)
    expect(layerScript).toBe(fs.readFileSync(path.join(scripts!, 'review-layer.js'), 'utf8'))
    expect(layerStyle).toBe(fs.readFileSync(path.join(scripts!, 'review-layer.css'), 'utf8'))
    expect(layerLabels).toEqual(LABELS)
  })
})

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'
import { addDecision, approveDecisions, editDecision, serializeDoc, skeleton } from '../../server/interview/brand'
import { parseFeedbackFile, readFeedback } from '../../server/presentation/feedback'

function pluginScripts(): string | null {
  const root = path.join(os.homedir(), '.claude/plugins/cache/wimsuenens/branding')
  if (!fs.existsSync(root)) return null
  const found = fs.readdirSync(root).map(d => path.join(root, d, 'scripts')).filter(d => fs.existsSync(path.join(d, 'feedback.mjs')) && fs.existsSync(path.join(d, 'brand.mjs')))
  found.sort((a, b) => fs.statSync(path.join(b, 'feedback.mjs')).mtimeMs - fs.statSync(path.join(a, 'feedback.mjs')).mtimeMs)
  return found[0] ?? null
}
const scripts = pluginScripts()

const doc = skeleton('Bike shop', 'en')
addDecision(doc, 'Purpose', 'We repair bikes.', 1)
addDecision(doc, 'Audience', 'City cyclists.', 2)
addDecision(doc, 'Rules', 'No exclamation marks.', 3)
approveDecisions(doc, [3])

const file = (name: string, saved: string, extra: object = {}) => JSON.stringify({
  format: 'branding-feedback', formatVersion: 1, brand: 'Bike shop', name, saved, general: '', slides: [], decisions: [], ...extra
})
const entry = (id: string, rest: object) => ({ id, original: '', proposal: null, comment: '', agree: false, remove: false, ...rest })

describe('feedback of readers', () => {
  it('refuses what is not a feedback file of this brand', () => {
    expect(parseFeedbackFile('{nope', 'Bike shop')).toEqual({ ok: false, reason: 'not JSON' })
    expect(parseFeedbackFile('{"format":"x"}', 'Bike shop')).toMatchObject({ ok: false })
    expect(parseFeedbackFile(file('Ann', '2026-01-01', { brand: 'Other' }), 'Bike shop')).toMatchObject({ ok: false, reason: expect.stringContaining('not on "Bike shop"') })
    expect(parseFeedbackFile(file('Ann', '2026-01-01'), 'Bike shop')).toMatchObject({ ok: true, name: 'Ann' })
  })

  it('sets proposals and opinions against the text as it is now', () => {
    const report = readFeedback(doc, [
      { id: 'a', text: file('Ann', '2026-02-01', { decisions: [entry('D1', { original: 'We repair bikes.', proposal: 'We repair bikes first.', comment: 'Shorter?', agree: true }), entry('D2', { original: 'Old text.', proposal: 'Cyclists in Ghent.', remove: true }), entry('D9', { original: 'Gone.', comment: 'Why was it dropped?' })], general: 'Nice work.', slides: [{ id: 's2', title: 'Why', comment: 'Too dense.' }] }) },
      { id: 'b', text: file('Ben', '2026-02-02', { decisions: [entry('D1', { original: 'We repair bikes.', proposal: 'We fix bikes.' })] }) }
    ])
    const d1 = report.decisions.find(d => d.id === 'D1')!
    expect(d1.proposals.map(p => [p.name, p.state])).toEqual([['Ann', 'new'], ['Ben', 'new']])
    expect(d1.conflict).toBe(true)
    expect(d1.agree).toEqual(['Ann'])
    expect(d1.comments).toEqual([{ name: 'Ann', text: 'Shorter?' }])
    const d2 = report.decisions.find(d => d.id === 'D2')!
    expect(d2.proposals[0]!.state).toBe('stale')
    expect(d2.earlier).toEqual([{ name: 'Ann', said: 'remove', original: 'Old text.' }])
    expect(report.gone.map(g => g.id)).toEqual(['D9'])
    expect(report.general).toEqual([{ name: 'Ann', text: 'Nice work.' }])
    expect(report.slides[0]).toMatchObject({ id: 's2', comments: [{ name: 'Ann', text: 'Too dense.' }] })
  })

  it('keeps the latest file of a reader and says what it left out', () => {
    const report = readFeedback(doc, [
      { id: 'old', text: file('Ann', '2026-01-01', { general: 'Old.' }) },
      { id: 'new', text: file('ann', '2026-03-01', { general: 'New.' }) },
      { id: 'bad', text: '{}' }
    ])
    expect(report.general).toEqual([{ name: 'ann', text: 'New.' }])
    expect(report.skipped.map(s => s.id).sort()).toEqual(['bad', 'old'])
  })

  it('marks a proposal as applied once the text is the proposal', () => {
    const next = skeleton('Bike shop', 'en')
    addDecision(next, 'Purpose', 'We repair bikes first.', 1)
    const report = readFeedback(next, [{ id: 'a', text: file('Ann', '2026-02-01', { decisions: [entry('D1', { original: 'We repair bikes.', proposal: 'We repair bikes first.', agree: true })] }) }])
    expect(report.decisions[0]!.proposals[0]!.state).toBe('applied')
    expect(report.decisions[0]!.agree).toEqual([])
    editDecision(next, 1, 'Something else.')
    expect(readFeedback(next, [{ id: 'a', text: file('Ann', '2026-02-01', { decisions: [entry('D1', { original: 'We repair bikes.', proposal: 'We repair bikes first.' })] }) }]).decisions[0]!.proposals[0]!.state).toBe('stale')
  })

  it.skipIf(!scripts)('reads feedback as the plugin does', async () => {
    const { parseBrand } = await import(pathToFileURL(path.join(scripts!, 'brand.mjs')).href)
    const plugin = await import(pathToFileURL(path.join(scripts!, 'feedback.mjs')).href)
    const files = [
      { id: 'a', text: file('Ann', '2026-02-01', { decisions: [entry('D1', { original: 'We repair bikes.', proposal: 'We fix bikes.', comment: 'c', agree: true }), entry('D2', { original: 'Old.', remove: true }), entry('D9', { original: 'x', comment: 'y' })], general: 'g', slides: [{ id: 's2', title: 'Why', comment: 'd' }] }) },
      { id: 'b', text: file('Ben', '2026-02-02', { decisions: [entry('D1', { original: 'We repair bikes.', proposal: 'We mend bikes.' })] }) },
      { id: 'c', text: file('Ann', '2026-01-01') },
      { id: 'd', text: 'nope' }
    ]
    const theirs = plugin.readFeedback(parseBrand(serializeDoc(doc)).brand, files.map(f => ({ file: f.id, text: f.text })))
    const ours = readFeedback(doc, files)
    expect(ours.decisions).toEqual(theirs.decisions)
    expect(ours.slides).toEqual(theirs.slides)
    expect(ours.general).toEqual(theirs.general)
    expect(ours.gone).toEqual(theirs.gone)
    expect(ours.skipped.map(s => [s.id, s.reason])).toEqual(theirs.skipped.map((s: { file: string, reason: string }) => [s.file, s.reason]))
  })
})

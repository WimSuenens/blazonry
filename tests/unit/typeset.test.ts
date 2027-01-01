import fs from 'node:fs'
import { describe, expect, it } from 'vitest'
import { approveDecisions, editDecision } from '../../server/interview/brand'
import { renderGuide } from '../../server/presentation/guide'
import { renderPresentation } from '../../server/presentation/render'
import { markdownOf, reviewPiece } from '../../server/review/review'
import { fullBook, withIcons } from './book-fixture'
import { typeset } from '../../server/interview/typeset'

const shown = (text: string) => typeset(text).replaceAll('\u00A0', '~')

describe('the French space that must not break', () => {
  it('stands before ? ! : ; and inside « »', () => {
    expect(shown('Gardez-vous le nom Roue et Rayon ?')).toBe('Gardez-vous le nom Roue et Rayon~?')
    expect(shown('On dit « vous » au client ; pas « tu ».')).toBe('On dit «~vous~» au client~; pas «~tu~».')
    expect(shown('Le tort (« Cela n\'aurait pas dû arriver. ») : puis une date.')).toBe('Le tort («~Cela n\'aurait pas dû arriver.~»)~: puis une date.')
    expect(shown('Vraiment ?!')).toBe('Vraiment~?!')
  })

  it('leaves English, Dutch and times alone, and does nothing twice', () => {
    for (const text of ['Who buys? Name one: a person.', 'Wie koopt er? Noem er één: een mens.', 'Open at 10:30; closed on Sunday!', 'https://example.org/a?b=c', 'a :root selector']) expect(typeset(text)).toBe(text)
    expect(typeset(typeset('Quoi ?'))).toBe(typeset('Quoi ?'))
  })

  it('is in every French text of the app', () => {
    for (const line of fs.readFileSync('i18n/locales/fr.json', 'utf8').split('\n')) {
      const text = line.match(/^\s*(?:"[^"]+": )?"(.*)",?$/)?.[1]
      if (text) expect(shown(text)).toBe(text.replaceAll('\u00A0', '~'))
    }
  })

  // The decisions are English sentences without a colon, so every colon here is ours. An English label
  // that was left behind shows up too: "Icons: Heroicons".
  it('stands before every colon of a French presentation, style guide and review', async () => {
    const doc = withIcons(fullBook('fr', false))
    editDecision(doc, 2, 'Most customers come back.')
    approveDecisions(doc, 'all')
    const seen = (html: string) => html.replace(/<(style|script)[^]*?<\/\1>/g, '').replace(/<[^>]+>/g, '\n')
    const spoken = (html: string) => [...html.matchAll(/ (?:aria-label|title|alt)="([^"]*)"/g)].map(m => m[1]!).join('\n')
    const review = markdownOf(await reviewPiece(doc, { kind: 'text', name: 'test', text: 'BIKE SHOP!' }, null, { title: 'Test', date: '2027-01-01' }))
    const pages = [renderPresentation(doc), renderGuide(doc)]
    for (const text of [...pages.map(seen), review]) expect(text).toContain('\u00A0:')
    for (const text of [...pages.map(seen), ...pages.map(spoken), review]) {
      expect(text.match(/.*[^\s\u00A0]:\s.*/g) ?? []).toEqual([])
    }
  })

  // In a page a colon after a label comes from the locale file, so that French can put its space before it.
  it('is never skipped by a colon that a page writes itself', () => {
    const files = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? files(`${dir}/${e.name}`) : e.name.endsWith('.vue') ? [`${dir}/${e.name}`] : []))
    const found = files('app').flatMap(f => [...fs.readFileSync(f, 'utf8').matchAll(/(?:\}\}|\}\}<\/\w+>)[:;?!](?=\s|<).*/g)].map(m => `${f}: ${m[0]}`))
    expect(found).toEqual([])
  })
})

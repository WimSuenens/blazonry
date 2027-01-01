import fs from 'node:fs'
import { describe, expect, it } from 'vitest'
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
})

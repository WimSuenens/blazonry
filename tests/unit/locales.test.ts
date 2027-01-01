import fs from 'node:fs'
import { describe, expect, it } from 'vitest'
import { PATTERNS } from '../../app/utils/error-patterns'
import { ERRORS, serverText } from '../../app/utils/errors'
import { serverSentences } from './server-sentences'

type Tree = { [key: string]: string | Tree | (string | Tree)[] }
const LOCALES = ['en', 'nl', 'fr'] as const
const load = (locale: string): Tree => JSON.parse(fs.readFileSync(`i18n/locales/${locale}.json`, 'utf8'))

// Every leaf as `path`: string. An array item is `path.<index>`.
function leaves(tree: Tree | (string | Tree)[], prefix = ''): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (typeof value === 'string') out[path] = value
    else Object.assign(out, leaves(value, path))
  }
  return out
}

const messages = Object.fromEntries(LOCALES.map(locale => [locale, leaves(load(locale))]))

describe('locales', () => {
  it.each(['nl', 'fr'])('%s has exactly the keys of en', (locale) => {
    expect(Object.keys(messages[locale]!).sort()).toEqual(Object.keys(messages.en!).sort())
  })

  it.each(LOCALES)('%s has no empty text', (locale) => {
    for (const [key, text] of Object.entries(messages[locale]!)) expect(text.trim(), `${locale}: ${key}`).not.toBe('')
  })

  // The grade of a principle is a key, not a word: the page translates it through "grades".
  it.each(LOCALES)('%s names only known evidence grades', (locale) => {
    for (const [key, text] of Object.entries(messages[locale]!)) {
      if (key.endsWith('.grade') && key.startsWith('knowledge.items')) expect(['replicated', 'contested', 'folklore'], key).toContain(text)
    }
  })
})

// The brand's counted rules for copy (brand.md D13 and D14), checked on every text of the app in every language, except the
// demo components, which show sample answers of a fictional company.
const COPY = /^(?!demo\b)/
const NEVER = ['magic', 'instantly', 'generate', 'stunning', 'ai-powered']

describe('marketing copy follows the brand', () => {
  for (const locale of LOCALES) {
    const copy = Object.entries(messages[locale]!).filter(([key]) => COPY.test(key) && !key.endsWith('.grade'))

    it(`${locale}: no exclamation marks and none of the words the brand never uses`, () => {
      expect(copy.length).toBeGreaterThan(25)
      for (const [key, text] of copy) {
        expect(text, `${locale}: ${key}`).not.toContain('!')
        for (const word of NEVER) expect(text.toLowerCase(), `${locale}: ${key}`).not.toContain(word)
      }
    })

    it(`${locale}: sentences have at most 20 words`, () => {
      for (const [key, text] of copy) {
        for (const sentence of text.split(/(?<=[.:?])\s+/)) {
          expect(sentence.split(/\s+/).filter(Boolean).length, `${locale}: ${key}: ${sentence}`).toBeLessThanOrEqual(20)
        }
      }
    })
  }
})

// Every key a page or a script asks for by its literal name is a key of the English file. A key built at run time
// (`t(`a.${b}`)`) is not seen here.
describe('keys in use', () => {
  const files = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? files(`${dir}/${e.name}`) : /\.(vue|ts)$/.test(e.name) ? [`${dir}/${e.name}`] : []))
  const keys = Object.keys(messages.en!)
  it('exist in the English file', () => {
    const missing: string[] = []
    let seen = 0
    for (const file of files('app')) {
      for (const m of fs.readFileSync(file, 'utf8').matchAll(/\b(?:t|\$t|tm|rt)\(\s*'([^'$`]+)'/g)) {
        seen++
        const key = m[1]!
        if (!keys.some(k => k === key || k.startsWith(`${key}.`))) missing.push(`${file}: ${key}`)
      }
    }
    expect(seen).toBeGreaterThan(200)
    expect(missing).toEqual([])
  })
})

// The sentences the server answers with are English; the app shows the Dutch or French one from `app/utils/errors.ts`.
describe('the sentences of the server', () => {
  const said = serverSentences()
  // What the app itself says when a request fails without a sentence.
  const fixed = new Set(['Something went wrong. Try again.', ...said.filter(s => !PATTERNS.some(([en]) => en === s.text)).filter(s => s.text in ERRORS.nl).map(s => s.text)])

  it.each(['nl', 'fr'] as const)('%s has no fixed sentence that is gone', (locale) => {
    expect(fixed.size).toBeGreaterThan(60)
    expect(Object.keys(ERRORS[locale]).sort()).toEqual([...fixed].sort())
  })

  it.each(['nl', 'fr'] as const)('%s has every sentence the server can say, also with a name or a number inside', (locale) => {
    expect(said.length).toBeGreaterThan(190)
    expect(said.filter(s => serverText(s.text, locale) === s.text).map(s => `${s.file}: ${s.text}`)).toEqual([])
  })

  it('keep the same parts in every language, and none that the server no longer says', () => {
    const parts = (text: string) => [...text.matchAll(/\{\w+\}/g)].map(m => m[0]).sort()
    const fills = (text: string) => text.replace(/\{\w+\}/g, '7')
    const now = new Set(said.map(s => s.text))
    for (const [en, nl, fr] of PATTERNS) {
      expect(parts(nl), en).toEqual(parts(en))
      expect(parts(fr), en).toEqual(parts(en))
    }
    // The file in front of a reason is put there by the page that lists them.
    expect(PATTERNS.map(([en]) => en).filter(en => !now.has(fills(en)) && !en.startsWith('{file}'))).toEqual([])
  })

  it('fill in the part, translate what it holds, and leave the unknown as it is', () => {
    expect(serverText('The site answered with an error (503).', 'nl')).toBe('De site antwoordde met een fout (503).')
    expect(serverText('The section "Core message" is not yours to change.', 'nl', () => 'Kernboodschap')).toBe('De sectie “Kernboodschap” kun je niet wijzigen.')
    expect(serverText('This logo does not pass: colour #FF00FF is not in the palette of brand.md; the logo names no colour; give every shape an explicit fill or stroke from the palette; something new.', 'nl'))
      .toBe('Dit logo komt niet door de controle: kleur #FF00FF staat niet in het palet van brand.md; het logo noemt geen kleur; geef elke vorm een vulling of lijn uit het palet; something new.')
    expect(serverText('This set does not pass: bike.svg: the icon draws nothing; lamp.svg: the icon holds a raster image.', 'fr')).toBe('Ce jeu ne passe pas le contrôle : bike.svg : l’icône ne dessine rien; lamp.svg : l’icône contient une image matricielle.')
    expect(serverText('No such sentence.', 'nl')).toBe('No such sentence.')
    expect(serverText('The site answered with an error (503).', 'en')).toBe('The site answered with an error (503).')
  })

  it.each(['nl', 'fr'] as const)('%s follows the brand copy rules', (locale) => {
    for (const [english, text] of [...Object.entries(ERRORS[locale]), ...PATTERNS.map(([en, nl, fr]) => [en, { nl, fr }[locale]] as const)]) {
      expect(text, english).not.toContain('!')
      expect(text.trim(), english).not.toBe('')
      for (const sentence of text.split(/(?<=[.:?])\s+/)) expect(sentence.split(/\s+/).length, `${locale}: ${text}`).toBeLessThanOrEqual(20)
    }
  })
})

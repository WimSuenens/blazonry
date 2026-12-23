import fs from 'node:fs'
import { describe, expect, it } from 'vitest'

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

// The brand's counted rules for copy (brand.md D13 and D14), checked on every language of the marketing page and of the
// account, admin and project pages.
const COPY = /^(meta\.description|hero|how|why|decisions|files|knowledge|open|footer|login|setup|invite|account|admin|projects)\b/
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

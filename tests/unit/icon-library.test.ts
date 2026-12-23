import fs from 'node:fs'
import { beforeEach, describe, expect, it } from 'vitest'
import { NotMeasured, decidedStroke, forgetSets, licenceFile, licenceText, loadSet, measure, specimenNames, specimenSvg, specimensOf } from '../../server/icons/library'
import type { IconifySet } from '../../server/icons/library'
import { loadPlugin, pluginScripts } from './plugin'

const scripts = pluginScripts(['icon-stroke.mjs', 'icon-specimens.mjs'])
const heroicons = JSON.parse(fs.readFileSync('node_modules/@iconify-json/heroicons/icons.json', 'utf8')) as IconifySet
const fake = (set: unknown, ok = true, status = 200) => async () => ({ ok, status, json: async () => set, text: async () => String(set) })
const tiny: IconifySet = {
  height: 24,
  info: { name: 'Tiny', license: { spdx: 'MIT', url: 'https://github.com/a/b/blob/main/LICENSE' } },
  icons: {
    house: { body: '<path stroke-width="2" d="M0 0"/>' },
    search: { body: '<path stroke-width="2" d="M0 0"/><circle stroke-width="1" r="1"/>' },
    user: { body: '<path stroke-width="1.5" d="M0 0"/>' },
    blob: { body: '<path d="M0 0"/>' }
  }
}

beforeEach(forgetSets)

describe('measuring a set', () => {
  it('finds the stroke most icons use, the filled ones and the licence', () => {
    expect(measure(tiny)).toEqual({ name: 'Tiny', spdx: 'MIT', licence: 'open', grid: 24, total: 4, filled: 1, strokes: [{ px: 2, icons: 2 }, { px: 1.5, icons: 1 }] })
  })
  it('scales a stroke to a 24 px grid', () => {
    expect(measure({ icons: { a: { body: '<path stroke-width="2"/>', height: 16 } } }).strokes).toEqual([{ px: 3, icons: 1 }])
  })
  it('calls a licence outside the open list licensed, and one that is not named unknown', () => {
    expect(measure({ info: { license: { spdx: 'CC-BY-4.0' } } }).licence).toBe('licensed')
    expect(measure({}).licence).toBeNull()
  })
  it('reads Heroicons as 1.5 px, MIT, open', async () => {
    const m = measure((await loadSet('heroicons')).set)
    expect(m.strokes[0]).toMatchObject({ px: 1.5 })
    expect(m).toMatchObject({ spdx: 'MIT', licence: 'open', grid: 24 })
  })
})

describe('loading a set', () => {
  it('prefers the installed package, and never calls out for it', async () => {
    const fetchImpl = () => {
      throw new Error('called out')
    }
    const { from } = await loadSet('heroicons', { fetchImpl })
    expect(from).toBe('local package')
  })
  it('refuses a prefix that is not offered, so no address is made from what a person typed', async () => {
    await expect(loadSet('../../etc', { fetchImpl: fake({}) })).rejects.toThrow('not one of the sets offered')
  })
  it('fetches an uninstalled set from jsDelivr once, with its info, and says so', async () => {
    const urls: string[] = []
    const fetchImpl = async (url: string) => {
      urls.push(url)
      return { ok: true, status: 200, json: async () => (url.endsWith('info.json') ? tiny.info : { icons: tiny.icons, height: 24 }), text: async () => '' }
    }
    const first = await loadSet('lucide', { dir: '/nowhere', fetchImpl })
    await loadSet('lucide', { dir: '/nowhere', fetchImpl })
    expect(first.from).toBe('jsDelivr')
    expect(first.set.info?.name).toBe('Tiny')
    expect(urls).toEqual(['https://cdn.jsdelivr.net/npm/@iconify-json/lucide/icons.json', 'https://cdn.jsdelivr.net/npm/@iconify-json/lucide/info.json'])
  })
  it('says not measured without the network, or when the host answers an error', async () => {
    await expect(loadSet('lucide', { dir: '/nowhere', offline: true })).rejects.toBeInstanceOf(NotMeasured)
    const down = async () => {
      throw new Error('offline')
    }
    await expect(loadSet('lucide', { dir: '/nowhere', fetchImpl: down })).rejects.toThrow('could not be reached')
    await expect(loadSet('tabler', { dir: '/nowhere', fetchImpl: fake({}, false, 503) })).rejects.toThrow('answered 503')
  })
})

describe('specimens and the licence text', () => {
  it('take the first name a set has for each concept, at most eight', () => {
    expect(specimenNames(tiny)).toEqual(['house', 'search', 'user'])
    expect(specimenNames(heroicons)).toHaveLength(8)
    expect(specimenNames(heroicons)).toContain('home')
  })
  it('are inline icons that name their set', () => {
    const [first] = specimensOf(tiny)
    expect(specimenSvg(first!, 'Tiny "set"')).toBe('<svg class="icon" viewBox="0 0 24 24" width="24" height="24" role="img" aria-label="house" data-icon="house" data-icon-set="Tiny &quot;set&quot;"><path stroke-width="2" d="M0 0"/></svg>')
  })
  it('read the licence text from the repository the set names, through jsDelivr', async () => {
    const urls: string[] = []
    const fetchImpl = async (url: string) => {
      urls.push(url)
      return { ok: true, status: 200, json: async () => ({}), text: async () => 'MIT License\n\nCopyright' }
    }
    const text = await licenceText(tiny.info, { fetchImpl })
    expect(urls).toEqual(['https://cdn.jsdelivr.net/gh/a/b@main/LICENSE'])
    expect(text).toBe('Tiny icons, licence MIT. Copied from https://github.com/a/b/blob/main/LICENSE\n\nMIT License\n\nCopyright\n')
    await expect(licenceText({ license: { spdx: 'MIT', url: 'https://example.org/x' } })).rejects.toThrow('copy it from https://example.org/x')
  })
  it('name the file as the plugin does', () => expect(licenceFile('Material Symbols')).toBe('LICENSE-material-symbols.txt'))
})

describe('the stroke a decision names', () => {
  it.each([
    ['Outline icons on a 24 px grid with a 1.5 px stroke.', 1.5],
    ['Icons: stroke of 2 px, outline only.', 2],
    ['Outline-iconen op een raster van 24 px met een lijndikte van 1,5 px.', 1.5],
    ['Icônes en contour, trait de 2 px.', 2],
    ['Real bikes, never stock.', null]
  ])('%s', (text, stroke) => expect(decidedStroke([text])).toBe(stroke))
})

describe.skipIf(!scripts)('against the plugin', () => {
  it('measures every offered set that is installed as icon-stroke.mjs does', async () => {
    const plugin = await loadPlugin(scripts!, 'icon-stroke.mjs')
    expect(measure(heroicons)).toEqual(plugin.measure(heroicons))
  })
  it('writes the same specimen markup as icon-specimens.mjs', async () => {
    const plugin = await loadPlugin(scripts!, 'icon-specimens.mjs')
    for (const s of specimensOf(heroicons)) expect(specimenSvg(s, 'Heroicons')).toBe(plugin.specimen(heroicons, 'Heroicons', s.name))
    expect(licenceFile('Heroicons')).toBe(plugin.licenceFile('Heroicons'))
  })
})

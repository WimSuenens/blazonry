import fs from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { forgetFonts, openFont } from '../../server/presentation/open-fonts'

const woff2 = fs.readFileSync('app/assets/fonts/examples/jost.woff2')
// Fontsource as a list of the files it has: anything else is not there.
const source = (files: Record<string, Buffer>, status = 200) => {
  const asked: string[] = []
  const fetchImpl = async (url: string) => {
    asked.push(url.split('/files/')[1] ?? url)
    const file = files[url.split('/files/')[1]!]
    return { ok: !!file && status === 200, status: file ? status : 404, arrayBuffer: async () => new Uint8Array(file ?? []).buffer as ArrayBuffer }
  }
  return { asked, fetchImpl }
}

beforeEach(forgetFonts)
afterEach(() => vi.unstubAllEnvs())

describe('the letters of an open font', () => {
  it('are looked up by the name of the font and nothing else, once', async () => {
    const { asked, fetchImpl } = source({ 'source-sans-3-latin-400-normal.woff2': woff2 })
    expect(await openFont('Source Sans 3', 400, fetchImpl)).toEqual(woff2)
    expect(await openFont('Source Sans 3', 400, fetchImpl)).toEqual(woff2)
    expect(asked).toEqual(['source-sans-3-latin-400-normal.woff2'])
  })

  it('come in the nearest weight the font has', async () => {
    const { asked, fetchImpl } = source({ 'gloock-latin-400-normal.woff2': woff2 })
    expect(await openFont('Gloock', 600, fetchImpl)).toEqual(woff2)
    expect(asked.at(-1)).toBe('gloock-latin-400-normal.woff2')
  })

  it('never make an address out of what somebody typed', async () => {
    const { asked, fetchImpl } = source({})
    await openFont('../../evil?x=1#@host/', 400, fetchImpl)
    for (const name of asked) expect(name).toMatch(/^[a-z0-9-]+\.woff2$/)
  })

  it('are not there for a font that Fontsource does not have, and that is remembered', async () => {
    const { asked, fetchImpl } = source({})
    expect(await openFont('Helvetica Neue', 600, fetchImpl)).toBeNull()
    const times = asked.length
    expect(await openFont('Helvetica Neue', 600, fetchImpl)).toBeNull()
    expect(asked).toHaveLength(times)
  })

  it('are asked for again after a failure, and refused when the file is no font', async () => {
    expect(await openFont('Jost', 400, () => Promise.reject(new Error('offline')))).toBeNull()
    expect(await openFont('Jost', 400, source({ 'jost-latin-400-normal.woff2': woff2 }, 503).fetchImpl)).toBeNull()
    expect(await openFont('Jost', 400, source({ 'jost-latin-400-normal.woff2': Buffer.from('<html>not a font</html>') }).fetchImpl)).toBeNull()
    expect(await openFont('Jost', 400, source({ 'jost-latin-400-normal.woff2': woff2 }).fetchImpl)).toEqual(woff2)
  })

  it('are not looked up when lookups are switched off', async () => {
    vi.stubEnv('BLAZONRY_NO_LOOKUPS', 'true')
    const { asked, fetchImpl } = source({ 'jost-latin-400-normal.woff2': woff2 })
    expect(await openFont('Jost', 400, fetchImpl)).toBeNull()
    expect(asked).toEqual([])
  })
})

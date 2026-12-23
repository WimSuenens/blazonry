import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { PageError, extractPage, isPublicAddress, readPage } from '../../server/context/fetch-page'

describe('isPublicAddress', () => {
  it.each(['8.8.8.8', '93.184.216.34', '2606:4700:4700::1111', '::ffff:8.8.8.8'])('%s is public', (ip) => {
    expect(isPublicAddress(ip)).toBe(true)
  })
  it.each([
    '127.0.0.1', '127.1.2.3', '10.0.0.5', '172.16.0.1', '172.31.255.255', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0',
    '224.0.0.1', '255.255.255.255', '::1', '::', 'fe80::1', 'fc00::1', 'fd12:3456::1', 'ff02::1', '::ffff:127.0.0.1', '::ffff:10.0.0.1', '2002:7f00:1::', 'not an address', ''
  ])('%s is not', (ip) => {
    expect(isPublicAddress(ip)).toBe(false)
  })
})

let server: http.Server
let base: string
const hits: string[] = []

beforeAll(async () => {
  server = http.createServer((req, res) => {
    hits.push(req.url!)
    const route: Record<string, () => void> = {
      '/': () => {
        res.setHeader('content-type', 'text/html; charset=utf-8')
        res.end('<html><head><title>Fix &amp; Go</title><meta name="description" content="We fix bikes in Ghent."><style>p{}</style></head><body><h1>Bike repair</h1><script>alert(1)</script><p>Since 1998, <b>two</b> workshops.</p></body></html>')
      },
      '/redirect': () => {
        res.writeHead(302, { location: '/' }).end()
      },
      '/to-metadata': () => {
        res.writeHead(302, { location: 'http://169.254.169.254/latest/meta-data/' }).end()
      },
      '/loop': () => {
        res.writeHead(302, { location: '/loop' }).end()
      },
      '/missing': () => {
        res.writeHead(404).end('no')
      },
      '/image': () => {
        res.setHeader('content-type', 'image/png')
        res.end('x')
      },
      '/big': () => {
        res.setHeader('content-type', 'text/plain')
        res.end('a'.repeat(50_000))
      }
    }
    ;(route[req.url!] ?? route['/missing']!)()
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})
afterAll(() => server.close())

// The server above is on loopback, so the default check refuses it, which is the point. Tests that need it to answer
// say so, and only for the address they mean.
const here = { isPublic: (_address: string, url: URL) => url.port === new URL(base).port }

describe('readPage', () => {
  it('refuses addresses inside the network, by literal and by name', async () => {
    for (const url of ['http://127.0.0.1/', 'http://localhost/', 'http://[::1]/', 'http://169.254.169.254/latest/meta-data/', 'http://10.1.2.3/', 'http://192.168.0.1/']) {
      await expect(readPage(url)).rejects.toThrow('private network')
    }
    expect(hits).toEqual([])
  })

  it('refuses what is not a web address, a login in the address and unusual ports', async () => {
    await expect(readPage('ftp://example.org/')).rejects.toThrow('web address')
    await expect(readPage('file:///etc/passwd')).rejects.toThrow('web address')
    await expect(readPage('not a url')).rejects.toThrow('web address')
    await expect(readPage('https://user:pass@example.org/')).rejects.toThrow('user name')
    await expect(readPage('http://example.org:6379/')).rejects.toThrow('ports')
  })

  it('reads a page', async () => {
    const page = await readPage(`${base}/`, here)
    expect(page.body).toContain('<h1>Bike repair</h1>')
  })

  it('follows a redirect, and stops one that leads inside the network', async () => {
    expect((await readPage(`${base}/redirect`, here)).url).toBe(`${base}/`)
    await expect(readPage(`${base}/to-metadata`, here)).rejects.toThrow('private network')
    await expect(readPage(`${base}/loop`, here)).rejects.toThrow('too many times')
  })

  it('says why a page is not read', async () => {
    await expect(readPage(`${base}/missing`, here)).rejects.toThrow('error (404)')
    await expect(readPage(`${base}/image`, here)).rejects.toThrow('not a web page')
    await expect(readPage(`${base}/`, { isPublic: () => false })).rejects.toBeInstanceOf(PageError)
  })

  it('reads a large page only as far as the limit', async () => {
    const page = await readPage(`${base}/big`, { ...here, maxBytes: 1000 })
    expect(page.body.length).toBeLessThanOrEqual(1000)
    expect(page.body.length).toBeGreaterThan(0)
  })

  it('the installation can allow private addresses', async () => {
    process.env.BLAZONRY_CONTEXT_ALLOW_PRIVATE = 'true'
    try {
      expect((await readPage(`${base}/`)).body).toContain('Bike repair')
    } finally {
      delete process.env.BLAZONRY_CONTEXT_ALLOW_PRIVATE
    }
  })
})

describe('extractPage', () => {
  it('keeps the title, the description, the headings and the text, and drops scripts and styles', () => {
    const { title, extract } = extractPage('<html><head><title>Fix &amp; Go</title><meta name="description" content="We fix bikes in Ghent."><style>p{}</style></head><body><h1>Bike repair</h1><script>alert(1)</script><p>Since 1998, <b>two</b> workshops.</p></body></html>')
    expect(title).toBe('Fix & Go')
    expect(extract).toContain('We fix bikes in Ghent.')
    expect(extract).toContain('Headings: Bike repair')
    expect(extract).toContain('Since 1998, two workshops.')
    expect(extract).not.toContain('alert')
    expect(extract).not.toContain('p{}')
  })

  it('caps the extract', () => {
    expect(extractPage(`<body><p>${'word '.repeat(5000)}</p></body>`, 500).extract.length).toBeLessThanOrEqual(500)
  })

  it('returns nothing readable for a page without text', () => {
    expect(extractPage('<html><head><script>x()</script></head><body></body></html>').extract).toBe('')
  })
})

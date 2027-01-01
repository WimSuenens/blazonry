import { describe, expect, it } from 'vitest'
import { MAX_DOCUMENT_BYTES, MAX_DOCUMENT_TEXT, readDocument, zipEntry } from '../../app/utils/read-document'
import { packed, pdf, word } from './documents'

const file = (name: string, data: Uint8Array | string) => {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data
  return { name, size: bytes.length, arrayBuffer: async () => bytes.slice().buffer as ArrayBuffer }
}
const text = async (name: string, data: Uint8Array | string) => (await readDocument(file(name, data))).text
const long = 'We repair bicycles in Ghent since 1998.'

describe('a document read in the browser', () => {
  it('Word: paragraphs, tabs and breaks, without deleted text, field codes or the second copy of a text box', async () => {
    const body = `<w:p><w:r><w:t>We repair </w:t></w:r><w:r><w:t xml:space="preserve">bicycles &amp; trailers</w:t></w:r><w:del><w:delText>cheap</w:delText></w:del></w:p>
      <w:p><w:r><w:instrText>PAGE</w:instrText><w:t>Price:</w:t><w:tab/><w:t>&#8364; 49</w:t><w:br/><w:t>L&#x2019;atelier</w:t></w:r></w:p>
      <mc:AlternateContent><mc:Choice><w:p><w:r><w:t>In a box.</w:t></w:r></w:p></mc:Choice><mc:Fallback><w:p><w:r><w:t>In a box.</w:t></w:r></w:p></mc:Fallback></mc:AlternateContent><w:tbl/><w:tcPr/>`
    expect(await text('about.docx', word(body))).toBe('We repair bicycles & trailers\nPrice: \u20AC 49\nL\u2019atelier\nIn a box.')
  })
  it('PDF: every page', async () => {
    expect(await text('about.pdf', pdf([long, 'Every repair has a fixed price.']))).toBe(`${long}\n\nEvery repair has a fixed price.`)
  })
  it('text: with or without a mark, also from an old Windows program', async () => {
    expect(await text('a.txt', `\uFEFF${long}\r\n\r\n\r\n\r\nCaf\u00E9.`)).toBe(`${long}\n\nCaf\u00E9.`)
    expect(await text('a.md', new Uint8Array(Buffer.from(`${long} Caf\u00E9.`, 'latin1')))).toBe(`${long} Caf\u00E9.`)
    expect(await text('a.txt', new Uint8Array(Buffer.concat([Buffer.from([0xFF, 0xFE]), Buffer.from(long, 'utf16le')])))).toBe(long)
  })
  it('goes by what is in the file, not by its name', async () => {
    expect(await text('about.txt', pdf([long]))).toBe(long)
  })
  it.each([
    ['type', 'photo.png', long],
    ['type', 'sheet.xlsx', packed({ 'xl/workbook.xml': '<x/>' })],
    ['old', 'about.doc', new Uint8Array([0xD0, 0xCF, 0x11, 0xE0, 1, 2])],
    ['locked', 'about.docx', new Uint8Array([0xD0, 0xCF, 0x11, 0xE0, 1, 2])],
    ['locked', 'about.docx', packed({ 'word/document.xml': '<w:p/>' }, { flags: 1 })],
    ['empty', 'scan.pdf', pdf([''])],
    ['empty', 'empty.docx', word('<w:p/>')],
    ['broken', 'half.pdf', '%PDF-1.4 and nothing more'],
    ['broken', 'half.docx', word('<w:p/>').slice(0, 60)]
  ])('says what is wrong: %s, %s', async (problem, name, data) => {
    await expect(readDocument(file(name, data))).rejects.toMatchObject({ problem })
  })
  it('stops at what is too large, packed or not, and says when a text is cut', async () => {
    await expect(readDocument({ ...file('a.txt', long), size: MAX_DOCUMENT_BYTES + 1 })).rejects.toMatchObject({ problem: 'large' })
    await expect(zipEntry(packed({ 'word/document.xml': 'a'.repeat(200_000) }), 'word/document.xml', 100_000)).rejects.toMatchObject({ problem: 'large' })
    const cut = await readDocument(file('a.txt', 'word '.repeat(MAX_DOCUMENT_TEXT / 4)))
    expect([cut.text.length, cut.cut]).toEqual([MAX_DOCUMENT_TEXT, true])
    expect((await readDocument(file('a.txt', long))).cut).toBe(false)
  })
})

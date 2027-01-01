// The text of a document, read in the browser: the file itself never goes to the server. Word is a zip with XML, which a
// browser can open by itself; for a PDF the reader is loaded when somebody chooses one.
export const MAX_DOCUMENT_BYTES = 20_000_000
// What goes to the model for a summary, at most. About fifty pages.
export const MAX_DOCUMENT_TEXT = 100_000
const MAX_PAGES = 300
const MAX_XML = 30_000_000

export type DocumentProblem = 'type' | 'old' | 'large' | 'empty' | 'locked' | 'broken' | 'browser'
export class DocumentError extends Error {
  constructor(public problem: DocumentProblem) {
    super(problem)
  }
}

const startsWith = (data: Uint8Array, bytes: number[]) => bytes.every((b, i) => data[i] === b)
const tidy = (text: string) => text.replace(/\r\n?/g, '\n').replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim()

// `cut` is true when the document is longer than what is summarised.
export async function readDocument(file: { name: string, size: number, arrayBuffer: () => Promise<ArrayBuffer> }): Promise<{ text: string, cut: boolean }> {
  if (file.size > MAX_DOCUMENT_BYTES) throw new DocumentError('large')
  const data = new Uint8Array(await file.arrayBuffer())
  const text = tidy(await textOf(data, file.name))
  // A scan holds pictures of text. A few loose characters are no text either.
  if (text.replace(/\s/g, '').length < 20) throw new DocumentError('empty')
  return { text: text.slice(0, MAX_DOCUMENT_TEXT), cut: text.length > MAX_DOCUMENT_TEXT }
}

// What a file is, its first bytes say; its name only decides for plain text, which has no mark.
async function textOf(data: Uint8Array, name: string): Promise<string> {
  if (startsWith(data, [0x25, 0x50, 0x44, 0x46])) return pdfText(data)
  if (startsWith(data, [0x50, 0x4B, 0x03, 0x04])) return wordText(data)
  // The container of Word before 2007, and of a .docx with a password.
  if (startsWith(data, [0xD0, 0xCF, 0x11, 0xE0])) throw new DocumentError(/\.docx$/i.test(name) ? 'locked' : 'old')
  if (/\.(txt|md|markdown|text)$/i.test(name)) return plainText(data)
  throw new DocumentError('type')
}

function plainText(data: Uint8Array): string {
  if (startsWith(data, [0xFF, 0xFE])) return new TextDecoder('utf-16le').decode(data)
  if (startsWith(data, [0xFE, 0xFF])) return new TextDecoder('utf-16be').decode(data)
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(data)
  } catch {
    return new TextDecoder('windows-1252').decode(data)
  }
}

async function wordText(data: Uint8Array): Promise<string> {
  const xml = await zipEntry(data, 'word/document.xml')
  if (xml === null) throw new DocumentError('type')
  return wordXml(new TextDecoder().decode(xml))
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'' }
const unescapeXml = (text: string) => text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (whole, hex?: string, dec?: string, name?: string) => {
  if (name) return ENTITIES[name] ?? whole
  const code = hex ? parseInt(hex, 16) : Number(dec)
  return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : ' '
})

// The words of a Word document in reading order. Deleted text and field codes have tags of their own and stay out; a text
// box is in the file twice, the second time for old versions of Word.
export function wordXml(xml: string): string {
  const once = xml.replace(/<mc:Fallback\b[\s\S]*?<\/mc:Fallback>/g, '')
  let text = ''
  for (const m of once.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:(tab|br|cr|noBreakHyphen)\b[^>]*\/>|<\/w:(p)>/g)) {
    text += m[1] !== undefined ? unescapeXml(m[1]) : m[3] || m[2] === 'br' || m[2] === 'cr' ? '\n' : m[2] === 'noBreakHyphen' ? '-' : ' '
  }
  return text
}

// One file out of a zip, found through the list at its end. What it unpacks to has a limit: a small zip can hold a
// very large file.
export async function zipEntry(data: Uint8Array<ArrayBufferLike>, wanted: string, limit = MAX_XML): Promise<Uint8Array | null> {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  try {
    let end = data.length - 22
    const stop = Math.max(0, end - 0xFFFF)
    while (end >= stop && view.getUint32(end, true) !== 0x06054B50) end--
    if (end < stop) throw new DocumentError('broken')
    let at = view.getUint32(end + 16, true)
    for (let i = view.getUint16(end + 10, true); i > 0; i--) {
      if (view.getUint32(at, true) !== 0x02014B50) throw new DocumentError('broken')
      const nameLength = view.getUint16(at + 28, true)
      if (new TextDecoder().decode(data.subarray(at + 46, at + 46 + nameLength)) === wanted) {
        const method = view.getUint16(at + 10, true)
        const size = view.getUint32(at + 20, true)
        const local = view.getUint32(at + 42, true)
        const from = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true)
        const packed = data.slice(from, from + size)
        if (view.getUint16(at + 8, true) & 1) throw new DocumentError('locked')
        if (method === 0) return packed
        if (method !== 8) throw new DocumentError('broken')
        return await inflate(packed, limit)
      }
      at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true)
    }
    return null
  } catch (error) {
    throw error instanceof DocumentError ? error : new DocumentError('broken')
  }
}

async function inflate(packed: Uint8Array<ArrayBuffer>, limit: number): Promise<Uint8Array> {
  const reader = new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
  const parts: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > limit) {
      await reader.cancel()
      throw new DocumentError('large')
    }
    parts.push(value)
  }
  const all = new Uint8Array(size)
  let at = 0
  for (const part of parts) {
    all.set(part, at)
    at += part.length
  }
  return all
}

async function pdfText(data: Uint8Array): Promise<string> {
  // The reader needs it, and Safari has it from 18.4.
  if (typeof (globalThis as { Iterator?: unknown }).Iterator !== 'function') throw new DocumentError('browser')
  const { extractText, getDocumentProxy } = await import('unpdf')
  let pdf: Awaited<ReturnType<typeof getDocumentProxy>> | undefined
  try {
    pdf = await getDocumentProxy(data)
    if (pdf.numPages > MAX_PAGES) throw new DocumentError('large')
    const { text } = await extractText(pdf, { mergePages: false })
    return text.join('\n\n')
  } catch (error) {
    if (error instanceof DocumentError) throw error
    throw new DocumentError((error as Error).name === 'PasswordException' ? 'locked' : 'broken')
  } finally {
    await pdf?.loadingTask.destroy()
  }
}

import { z } from 'zod'
import { MAX_EXTRACT, MAX_PAGE, MAX_SOURCES } from '../../../../context/compile'
import { PageError, extractPage, readPage } from '../../../../context/fetch-page'

// The owner adds what they know: their own words, the summary of a document (`file` is its name), or a website that Blazonry
// reads for them.
export default defineEventHandler(async (event) => {
  const user = requireUser(event, 'owner')
  const { project, access } = loadProject(event, user)
  if (access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner adds context.' })
  const input = await parseBody(event, z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('text'), title: z.string().trim().max(100).optional(), file: z.string().trim().min(1).max(200).optional(), text: z.string().trim().min(1).max(MAX_EXTRACT) }),
    z.object({ kind: z.literal('url'), url: z.string().trim().min(1).max(2000) })
  ]))
  const store = useStore()
  if (store.listContext(project.id).length >= MAX_SOURCES) throw createError({ statusCode: 409, statusMessage: `A project holds at most ${MAX_SOURCES} sources. Remove one first.` })
  if (input.kind === 'text') {
    const id = store.addContext(project.id, { kind: 'text', title: input.file || input.title || 'Description', file: input.file, extract: input.text })
    return { id }
  }
  try {
    const page = await readPage(input.url)
    const { title, extract } = extractPage(page.body, MAX_PAGE)
    if (!extract) throw new PageError('Nothing readable was found on that page.')
    const id = store.addContext(project.id, { kind: 'url', title: title || new URL(page.url).hostname, url: page.url, extract })
    return { id }
  } catch (error) {
    if (error instanceof PageError) throw createError({ statusCode: 422, statusMessage: error.message })
    throw error
  }
})

import { z } from 'zod'
import { MAX_SOURCES } from '../../../../context/compile'
import { summarise } from '../../../../context/summary'
import { summariserFor } from '../../../../utils/summariser'
import { MAX_DOCUMENT_TEXT } from '../../../../../app/utils/read-document'

// A summary of the text of a document, for the owner to check. It writes nothing, and the text is not kept.
export default defineEventHandler(async (event) => {
  const user = requireUser(event, 'owner')
  limit(event, 'summary', 6, 60_000)
  const { project, access } = loadProject(event, user)
  if (access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner adds context.' })
  const { name, text } = await parseBody(event, z.object({ name: z.string().trim().min(1).max(200), text: z.string().trim().min(1).max(MAX_DOCUMENT_TEXT) }))
  if (useStore().listContext(project.id).length >= MAX_SOURCES) throw createError({ statusCode: 409, statusMessage: `A project holds at most ${MAX_SOURCES} sources. Remove one first.` })
  const ask = summariserFor(await modelForRun(user.id))
  let found
  try {
    found = await summarise(name, text, ask)
  } catch {
    throw createError({ statusCode: 502, statusMessage: 'The model did not answer. Try again in a minute.' })
  }
  if (!found) throw createError({ statusCode: 422, statusMessage: 'The model found nothing about the company in this document.' })
  return found
})

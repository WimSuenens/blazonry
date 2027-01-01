import { z } from 'zod'
import { brandOf } from '../../../../../interview/session'
import { MAX_MARK_BYTES, markKey, markSize, pngSize } from '../../../../../presentation/project-mark'
import { primaryLogo } from '../../../../../presentation/project-logo'

// The image of the logo, made by the browser of the owner. It is kept only when it is a PNG of the size that was asked for,
// made from the logo as it is now.
export default defineEventHandler(async (event) => {
  const user = requireUser(event, 'owner')
  const { project, access } = loadProject(event, user)
  if (access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner adds files.' })
  const input = await parseBody(event, z.object({ key: z.string().length(64), png: z.string().max(Math.ceil(MAX_MARK_BYTES / 3) * 4).regex(/^[A-Za-z0-9+/]+=*$/) }))
  const store = useStore()
  const { doc } = brandOf({ store, projectId: project.id, projectName: project.name })
  if (input.key !== markKey(store, project.id, doc)) throw createError({ statusCode: 409, statusMessage: 'The logo has changed. Open the page again.' })
  const png = Buffer.from(input.png, 'base64')
  const size = pngSize(png)
  const wanted = markSize(primaryLogo(store, project.id)!)!
  if (!size || size.width !== wanted.width || size.height !== wanted.height) throw createError({ statusCode: 422, statusMessage: 'This is not an image of the logo.' })
  store.putFile(project.id, 'logo-png', 'primary', { name: 'logo-primary.png', meta: { key: input.key }, data: png })
  return { ok: true }
})

import { serializeDoc } from '../../../interview/brand'
import { brandOf } from '../../../interview/session'

// The brand book as the file the branding plugin reads: branding/brand.md, format 1.
export default defineEventHandler((event) => {
  const user = requireUser(event)
  const { project } = loadProject(event, user)
  const { doc } = brandOf({ store: useStore(), projectId: project.id, projectName: project.name })
  setResponseHeaders(event, { 'Content-Type': 'text/markdown; charset=utf-8', 'Content-Disposition': 'attachment; filename="brand.md"', 'Cache-Control': 'no-store' })
  return serializeDoc(doc)
})

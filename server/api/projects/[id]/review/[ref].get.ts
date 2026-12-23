import { markdownOf } from '../../../../review/review'
import { reviewsOf } from '../../../../presentation/project-reviews'

// One kept review: the report as JSON, or with `?format=md` the Markdown the plugin keeps under `branding/reviews/`.
export default defineEventHandler((event) => {
  const user = requireUser(event)
  const { project } = loadProject(event, user)
  const ref = getRouterParam(event, 'ref')!
  const found = reviewsOf(useStore(), project.id).find(r => r.ref === ref)
  if (!found) throw createError({ statusCode: 404, statusMessage: 'Not found' })
  if (getQuery(event).format === 'md') {
    setHeader(event, 'content-type', 'text/markdown; charset=utf-8')
    setHeader(event, 'x-content-type-options', 'nosniff')
    setHeader(event, 'content-disposition', `attachment; filename="${found.name}"`)
    return markdownOf(found.report)
  }
  return found.report
})

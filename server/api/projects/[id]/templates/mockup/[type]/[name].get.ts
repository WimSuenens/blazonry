import { facts } from '../../../../../../interview/brand'
import { brandOf } from '../../../../../../interview/session'
import { langOf } from '../../../../../../presentation/render'
import { isType, layoutOf } from '../../../../../../templates/layouts'
import { mockupSvg } from '../../../../../../templates/build'

// The lo-fi mockup of one section of one layout (`<layout>-<section>.svg`), in the language of the brand book. It is drawn
// from fixed blocks and escaped labels, and served as an image that can run nothing.
export default defineEventHandler((event) => {
  const user = requireUser(event)
  const { project } = loadProject(event, user)
  const type = getRouterParam(event, 'type')!
  const [layoutId, ...rest] = getRouterParam(event, 'name')!.replace(/\.svg$/, '').split('-')
  if (!isType(type)) throw createError({ statusCode: 404, statusMessage: 'Not found' })
  const section = layoutOf(type, layoutId ?? '')?.sections.find(s => s.id === rest.join('-'))
  if (!section) throw createError({ statusCode: 404, statusMessage: 'Not found' })
  const store = useStore()
  const { doc } = brandOf({ store, projectId: project.id, projectName: project.name })
  setHeader(event, 'content-type', 'image/svg+xml; charset=utf-8')
  setHeader(event, 'content-security-policy', `default-src 'none'; style-src 'unsafe-inline'; sandbox`)
  setHeader(event, 'x-content-type-options', 'nosniff')
  setHeader(event, 'cache-control', 'no-store')
  return mockupSvg(section, langOf(facts(doc).language))
})

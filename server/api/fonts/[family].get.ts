import { openFont } from '../../presentation/open-fonts'

// The letters of an open font, for the choice of type and the drawing. 204 when they cannot be had: the page then says
// that it shows another typeface.
export default defineEventHandler(async (event) => {
  requireUser(event)
  limit(event, 'open-font', 120)
  const family = getRouterParam(event, 'family', { decode: true })!.slice(0, 80)
  const font = await openFont(family, getQuery(event).weight === '600' ? 600 : 400)
  if (!font) {
    setHeader(event, 'cache-control', 'no-store')
    return sendNoContent(event)
  }
  setHeader(event, 'content-type', 'font/woff2')
  setHeader(event, 'cache-control', 'private, max-age=604800')
  return font
})

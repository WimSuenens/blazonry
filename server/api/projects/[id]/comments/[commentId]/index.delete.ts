import { removeComment } from '../../../../../comments/comments'

export default defineEventHandler((event) => {
  commentStep(event, (ctx, doc) => removeComment(ctx, doc, getRouterParam(event, 'commentId')!))
  return { ok: true }
})

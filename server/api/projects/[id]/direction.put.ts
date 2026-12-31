import { z } from 'zod'
import { DIRECTIONS } from '../../../interview/scene'
import type { Direction } from '../../../interview/scene'

// The owner chose how the company sounds and moves.
export default defineEventHandler(async (event) => {
  const ctx = interviewContext(event, requireUser(event, 'owner'))
  if (ctx.access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner changes the brand book.' })
  const { direction } = await parseBody(event, z.object({ direction: z.enum(Object.keys(DIRECTIONS) as [Direction, ...Direction[]]) }))
  ctx.store.setDirection(ctx.projectId, direction)
  return { ok: true }
})

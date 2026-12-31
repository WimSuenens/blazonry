// The owner asked customers: the decision is no longer an assumption.
export default defineEventHandler((event) => {
  const ctx = interviewContext(event, requireUser(event, 'owner'))
  if (ctx.access !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Only the owner changes the brand book.' })
  ctx.store.clearAssumption(ctx.projectId, Number(getRouterParam(event, 'n')))
  return { ok: true }
})

import { interviewState } from '../../../interview/session'

// Where the interview stands for the signed-in person, without the decisions the agent reads.
export default defineEventHandler((event) => {
  const ctx = interviewContext(event, requireUser(event))
  const { next, context, ...state } = interviewState(ctx)
  return { ...state, hasContext: context.sources > 0, access: ctx.access, next: next ? { section: next.section } : undefined }
})

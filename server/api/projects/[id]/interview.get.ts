import { interviewState } from '../../../interview/session'

// Where the interview stands for the signed-in person, without the decisions the agent reads.
export default defineEventHandler((event) => {
  const ctx = interviewContext(event, requireUser(event))
  const { next, ...state } = interviewState(ctx)
  return { ...state, access: ctx.access, next: next ? { id: next.id, section: next.section, title: next.title } : undefined }
})

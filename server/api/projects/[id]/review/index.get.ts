import { reviewsOf } from '../../../../presentation/project-reviews'

// The reviews kept for the project, newest first, with the counts. Whoever may read the project may read them.
export default defineEventHandler((event) => {
  const user = requireUser(event)
  const { project, access } = loadProject(event, user)
  return { canEdit: access === 'owner', reviews: reviewsOf(useStore(), project.id).reverse().map(r => ({ ref: r.ref, title: r.report.title, date: r.report.date, findings: r.report.findings.length, blockers: r.report.findings.filter(f => f.severity === 'blocker').length, modelUsed: r.report.modelUsed })) }
})

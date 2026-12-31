import { HEADINGS, facts } from '../../../interview/brand'
import { plan } from '../../../interview/plan'
import { brandOf } from '../../../interview/session'

// The brand book of a project for its page: the facts, every section with its decisions, and who holds each section.
// Whoever may read the project reads the book, the administrator with a grant included.
export default defineEventHandler((event) => {
  const user = requireUser(event)
  const { project, access } = loadProject(event, user)
  const store = useStore()
  const { doc } = brandOf({ store, projectId: project.id, projectName: project.name })
  const f = facts(doc)
  const holders = new Map(store.listAssignments(project.id).map(a => [a.section, a.userId]))
  const links = store.listDecisionLinks(project.id)
  const assumed = new Set(store.listAssumptions(project.id))
  const reviews = store.listReviews(project.id)
  const people = new Map([store.getUser(project.ownerId)!, ...store.listMembers(project.id)].map(u => [u.id, u.name]))
  return {
    access,
    name: f.name,
    language: f.language,
    status: f.status,
    version: f.version,
    progress: plan({ states: store.listQuestionStates(project.id), assignments: store.listAssignments(project.id), viewer: { userId: '', kind: 'owner' } }).progress.map(p => ({ section: p.section, open: p.open, skipped: p.skipped })),
    colours: f.colours,
    fonts: f.fonts,
    sections: doc.sections.filter(s => (HEADINGS as readonly string[]).includes(s.heading) && s.heading !== 'Changes').map(s => ({
      heading: s.heading,
      decisions: s.lines.flatMap(l => ('d' in l ? [{ n: l.d, status: l.s, text: l.t, restsOn: links.filter(k => k.decision === l.d).map(k => k.restsOn), assumption: assumed.has(l.d), review: reviews.filter(r => r.decision === l.d).map(r => ({ because: r.because, why: r.why })) }] : [])),
      assignee: holders.has(s.heading) ? { id: holders.get(s.heading)!, name: people.get(holders.get(s.heading)!) ?? '' } : null
    })),
    changes: doc.sections.find(s => s.heading === 'Changes')?.lines.flatMap(l => ('x' in l && l.x.startsWith('- v') ? [l.x] : [])) ?? [],
    members: store.listMembers(project.id).map(m => ({ id: m.id, name: m.name }))
  }
})

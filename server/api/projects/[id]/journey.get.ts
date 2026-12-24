import { HEADINGS, facts } from '../../../interview/brand'
import { journey } from '../../../interview/journey'
import { plan } from '../../../interview/plan'
import { brandOf } from '../../../interview/session'
import { shield } from '../../../interview/shield'
import { storedFont } from '../../../presentation/project-fonts'
import { logoFiles } from '../../../presentation/project-logo'

// The route of a project, for the rail of the workshop. Whoever may read the project may read it; a collaborator gets
// the count of their own questions.
export default defineEventHandler((event) => {
  const user = requireUser(event)
  const { project, access } = loadProject(event, user)
  const store = useStore()
  const { doc } = brandOf({ store, projectId: project.id, projectName: project.name })
  const f = facts(doc)
  const { progress, mine } = plan({ states: store.listQuestionStates(project.id), assignments: store.listAssignments(project.id), viewer: { userId: user.id, kind: access === 'member' ? 'member' : 'owner' } })
  const sum = (key: 'total' | 'answered' | 'skipped' | 'open') => progress.reduce((n, p) => n + p[key], 0)
  const questions = access === 'member' ? mine : { total: sum('total'), answered: sum('answered'), skipped: sum('skipped'), open: sum('open') }

  const parts = doc.sections.filter(s => (HEADINGS as readonly string[]).includes(s.heading) && s.heading !== 'Changes')
  const decisions = parts.map(s => s.lines.flatMap(l => ('d' in l ? [l.s] : [])))
  const drafts = decisions.flat().filter(s => s === 'draft').length
  const sources = store.listContext(project.id).length
  const files = logoFiles(store, project.id)
  const logo = files.length > 0
  const approved = parts.flatMap(s => s.lines.flatMap(l => ('d' in l && l.s === 'approved' ? [l.d] : [])))
  const core = parts.find(s => s.heading === 'Core message')?.lines.flatMap(l => ('d' in l ? [l.t] : []))[0] ?? null
  return {
    name: project.name,
    access,
    sources,
    questions,
    drafts,
    approved,
    shield: shield(doc, progress),
    sheet: {
      name: parts.find(s => s.heading === 'Naming')?.lines.some(l => 'd' in l) ? f.name || project.name : null,
      core: core && (/[“"«]\s*([^”"»]+?)\s*[”"»]/.exec(core)?.[1] ?? core),
      colours: f.colours,
      fonts: f.fonts.map(font => ({ role: font.role, family: font.family, fallback: font.fallback, file: font.licence === 'open' && !!storedFont(store, project.id, font.role)?.licenceText })),
      logo: files.some(l => l.variant === 'primary')
    },
    undecided: decisions.filter(d => !d.length).length,
    drawable: f.colours.length > 0 && f.fonts.length > 0,
    ...journey({ access, sources, questions, mineOpen: mine.open, logo, drafts, decided: decisions.flat().length, approved: f.status === 'approved' })
  }
})

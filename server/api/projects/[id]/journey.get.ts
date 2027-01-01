import { lineOf } from '../../../../app/utils/scene'
import { countOf } from '../../../comments/comments'
import { startGiven } from '../../../context/compile'
import { HEADINGS, facts } from '../../../interview/brand'
import { journey } from '../../../interview/journey'
import { plan, tally } from '../../../interview/plan'
import { brandOf } from '../../../interview/session'
import { shield } from '../../../interview/shield'
import { fontsToShow } from '../../../interview/scene'
import { logoFiles } from '../../../presentation/project-logo'

// The route of a project, for the rail of the workshop. Whoever may read the project may read it; a collaborator gets
// the count of their own topics.
export default defineEventHandler((event) => {
  const user = requireUser(event)
  const { project, access } = loadProject(event, user)
  const store = useStore()
  const { doc } = brandOf({ store, projectId: project.id, projectName: project.name })
  const f = facts(doc)
  const { progress, mine } = plan({ states: store.listQuestionStates(project.id), assignments: store.listAssignments(project.id), viewer: { userId: user.id, kind: access === 'member' ? 'member' : 'owner' } })
  const topics = access === 'member' ? mine : tally(progress)

  const parts = doc.sections.filter(s => (HEADINGS as readonly string[]).includes(s.heading) && s.heading !== 'Changes')
  const decisions = parts.map(s => s.lines.flatMap(l => ('d' in l ? [l.s] : [])))
  const drafts = decisions.flat().filter(s => s === 'draft').length
  const sources = store.listContext(project.id).length + Number(startGiven(store.getStart(project.id)))
  const files = logoFiles(store, project.id)
  const logo = files.length > 0
  const approved = parts.flatMap(s => s.lines.flatMap(l => ('d' in l && l.s === 'approved' ? [l.d] : [])))
  const core = parts.find(s => s.heading === 'Core message')?.lines.flatMap(l => ('d' in l ? [l.t] : []))[0] ?? null
  return {
    name: project.name,
    access,
    sources,
    topics,
    drafts,
    comments: countOf(store, project.id, user.id),
    approved,
    shield: shield(doc, progress),
    sheet: {
      name: parts.find(s => s.heading === 'Naming')?.lines.some(l => 'd' in l) ? f.name || project.name : null,
      core: core && lineOf(core),
      colours: f.colours,
      fonts: fontsToShow(store, project.id, f.fonts),
      logo: files.some(l => l.variant === 'primary')
    },
    undecided: decisions.filter(d => !d.length).length,
    drawable: f.colours.length > 0 && f.fonts.length > 0,
    ...journey({ access, sources, topics, mineOpen: mine.open, logo, drafts, decided: decisions.flat().length, approved: f.status === 'approved' })
  }
})

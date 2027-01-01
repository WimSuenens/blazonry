// What the owner has told Blazonry about the company. Everyone who may open the project may read it.
export default defineEventHandler((event) => {
  const user = requireUser(event)
  const { project, access } = loadProject(event, user)
  const sources = useStore().listContext(project.id).map(s => ({ id: s.id, kind: s.kind, title: s.title, url: s.url, file: s.file, extract: s.extract, updatedAt: s.updatedAt }))
  return { sources, start: useStore().getStart(project.id), canEdit: access === 'owner' }
})

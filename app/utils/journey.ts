import type { StepId } from '~~/server/interview/journey'

// The pages of a project by the step of the route they belong to. The first page of a step is where the step opens.
export const STEP_PAGES: { id: StepId, pages: { path: string, label: string }[] }[] = [
  { id: 'tell', pages: [{ path: 'context', label: 'context.title' }] },
  { id: 'decide', pages: [{ path: 'interview', label: 'interview.title' }] },
  { id: 'draw', pages: [{ path: 'logo', label: 'logo.title' }, { path: 'fonts', label: 'fonts.title' }, { path: 'icons', label: 'icons.title' }, { path: 'own-icons', label: 'ownIcons.title' }] },
  { id: 'approve', pages: [{ path: 'brand', label: 'projects.brand' }, { path: 'presentation', label: 'projects.presentation' }] },
  { id: 'use', pages: [{ path: 'export', label: 'journey.files' }, { path: 'templates', label: 'templates.title' }, { path: 'review', label: 'journey.review' }] }
]
export const stepPath = (projectId: string, step: StepId) => `/projects/${projectId}/${STEP_PAGES.find(s => s.id === step)!.pages[0]!.path}`

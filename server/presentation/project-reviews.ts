import type { Store } from '../utils/store'
import { markdownOf, slugOf } from '../review/review'
import type { Report } from '../review/review'

const KEEP = 20

export interface Saved { ref: string, name: string, report: Report }

// Reviews are kept per project as JSON, newest last in the table; the folder gets each as `reviews/<date>-<slug>.md`, where
// the branding plugin keeps them.
export function saveReview(store: Store, projectId: string, report: Report): Saved {
  const base = `${report.date}-${slugOf(report.title)}`
  const taken = new Set(store.listFiles(projectId, 'review').map(f => f.ref))
  let ref = base
  for (let i = 2; taken.has(ref); i++) ref = `${base}-${i}`
  store.transaction(() => {
    store.putFile(projectId, 'review', ref, { name: `${ref}.md`, meta: { title: report.title, date: report.date, findings: report.findings.length, blockers: report.findings.filter(f => f.severity === 'blocker').length }, data: Buffer.from(JSON.stringify(report), 'utf8') })
    const all = store.listFiles(projectId, 'review')
    for (const old of all.slice(0, Math.max(0, all.length - KEEP))) store.deleteFile(projectId, 'review', old.ref)
  })
  return { ref, name: `${ref}.md`, report }
}

export function reviewsOf(store: Store, projectId: string): Saved[] {
  return store.listFiles(projectId, 'review').flatMap((f) => {
    const file = store.getFile(projectId, 'review', f.ref)
    try {
      return file ? [{ ref: f.ref, name: f.name, report: JSON.parse(file.data.toString('utf8')) as Report }] : []
    } catch {
      return []
    }
  })
}

export const reviewFiles = (store: Store, projectId: string) => reviewsOf(store, projectId).map(r => ({ name: `reviews/${r.name}`, data: markdownOf(r.report) }))

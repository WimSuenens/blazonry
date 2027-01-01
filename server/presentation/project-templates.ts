import { facts } from '../interview/brand'
import type { Doc } from '../interview/brand'
import { langOf } from './render'
import { WORDS } from '../templates/content'
import { buildTemplate, fileName, mockupSvg, officeName, recordOf } from '../templates/build'
import type { Choice } from '../templates/build'
import { CATALOGUE, TYPES, isType, layoutOf } from '../templates/layouts'
import type { Office } from '../templates/layouts'
import { buildDocx } from '../templates/docx'
import { buildPptx } from '../templates/pptx'
import { markOf } from './project-mark'
import type { Store } from '../utils/store'
import type { TemplateLink } from './project-icons'

export function choicesOf(store: Store, projectId: string): Choice[] {
  return TYPES.flatMap((type) => {
    const file = store.getFile(projectId, 'template', type)
    const layout = file ? String(file.meta.layout) : ''
    return file && layoutOf(type, layout) ? [{ type, layout, note: String(file.meta.note ?? '') }] : []
  })
}

export interface BuiltFile { name: string, data: string | Buffer }

const MIME: Record<Office, string> = {
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  potx: 'application/vnd.openxmlformats-officedocument.presentationml.template',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  dotx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.template'
}
export const officeMime = (file: string): string | undefined => MIME[file.split('.').pop() as Office]

// Headings are bold, except in a font file of the owner that has no bold.
function boldOf(store: Store, projectId: string): boolean {
  const weight = store.getFile(projectId, 'font-woff2', 'heading')?.meta.weight as [number, number] | undefined
  return !weight || weight[1] >= 600
}

// Every chosen template as the files that go out: the HTML (named for the brand version, `-draft` until approved), the Office files of a type that has them, its mockup,
// and the record of the choices. Made from the book as it is now, so a changed brand changes the templates.
export function builtTemplates(store: Store, projectId: string, doc: Doc, fontsCss: string, logo: string | undefined): { links: TemplateLink[], files: BuiltFile[] } {
  const choices = choicesOf(store, projectId)
  if (!choices.length) return { links: [], files: [] }
  const f = facts(doc)
  const lang = langOf(f.language)
  const w = WORDS[lang]
  const links: TemplateLink[] = []
  const files: BuiltFile[] = []
  const mark = markOf(store, projectId, doc)
  for (const c of choices) {
    const layout = layoutOf(c.type, c.layout)!
    const name = fileName(c.type, f.version, f.status !== 'approved')
    files.push({ name, data: buildTemplate({ doc, type: c.type, layout, fontsCss, logo, mark }) })
    const office = CATALOGUE[c.type].office ?? []
    for (const kind of office) {
      const input = { doc, layout, mark, template: kind === 'potx' || kind === 'dotx', bold: boldOf(store, projectId) }
      files.push({ name: officeName(c.type, f.version, f.status !== 'approved', kind), data: c.type === 'slide' ? buildPptx(input) : buildDocx({ ...input, type: c.type }) })
    }
    layout.sections.forEach(section => files.push({ name: `mockups/${c.type}-${c.layout}-${section.id}.svg`, data: mockupSvg(section, lang) }))
    links.push({ file: name, label: `${w.types[c.type]} · ${w.layouts[`${c.type}-${c.layout}`]}`, format: CATALOGUE[c.type].format.toUpperCase() })
    for (const kind of office) if (kind === 'pptx' || kind === 'docx') links.push({ file: officeName(c.type, f.version, f.status !== 'approved', kind), label: w.types[c.type], format: kind === 'pptx' ? 'PowerPoint' : 'Word' })
  }
  files.push({ name: 'templates.md', data: recordOf(doc, choices) })
  return { links, files }
}

export const typeFromFile = (file: string) => TYPES.find(t => file.startsWith(`${t}-v`))
export { isType }

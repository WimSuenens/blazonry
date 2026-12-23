import { setList, setScalar } from '../interview/brand'
import type { Doc } from '../interview/brand'
import { VARIANTS } from '../drawing/logo'
import type { Variant } from '../drawing/logo'
import type { Store } from '../utils/store'

export const logoPath = (variant: string) => `assets/logo-${variant}.svg`

export interface LogoFile { variant: Variant, origin: 'drawn' | 'uploaded', svg: string }

// The logo files of a project, in the order of the variants.
export function logoFiles(store: Store, projectId: string): LogoFile[] {
  return VARIANTS.flatMap((variant) => {
    const file = store.getFile(projectId, 'logo', variant)
    return file ? [{ variant, origin: (file.meta.origin === 'drawn' ? 'drawn' : 'uploaded') as LogoFile['origin'], svg: file.data.toString('utf8') }] : []
  })
}

// The `logo` list and `logo_status` of the book follow the files: a logo a model drew stays a concept until a designer
// finishes it; one the owner uploaded is theirs and counts as final. With no file left the list is empty.
export function syncLogo(doc: Doc, files: LogoFile[]) {
  setList(doc, 'logo', files.map(f => ({ variant: f.variant, path: logoPath(f.variant) })))
  if (files.length) setScalar(doc, 'logo_status', files.some(f => f.origin === 'drawn') ? 'concept' : 'final')
}

export const primaryLogo = (store: Store, projectId: string) => logoFiles(store, projectId).find(l => l.variant === 'primary')?.svg

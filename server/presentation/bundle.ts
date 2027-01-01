import { facts, serializeDoc } from '../interview/brand'
import type { Doc } from '../interview/brand'
import { INSTALL } from './install-fonts'
import type { Installable } from './install-fonts'
import { markOf } from './project-mark'
import type { Store } from '../utils/store'
import { NotApproved, renderGuide } from './guide'
import { fontsOf, slug } from './project-fonts'
import { iconAssets } from './project-icons'
import { logoFiles } from './project-logo'
import { ownAssets } from './project-own-icons'
import { buildSheet, buildSprite } from '../drawing/sprite'
import { builtTemplates, officeMime } from './project-templates'
import { reviewFiles } from './project-reviews'
import { renderPresentation } from './render'
import { tokensCss, tokensJson } from './tokens'
import { zip } from './zip'

// The folder `branding/` of the branding plugin, as one zip: what a repository needs so that the plugin's skills and
// checks work on it. The style guide is there only when the book is approved; what is missing is said in README.txt.
// `install`: the fonts for the Office templates, fetched before; they go in only when such a template is there.
export function bundle(store: Store, projectId: string, doc: Doc, install?: Installable): { file: Buffer, name: string, notes: string[] } {
  const f = facts(doc)
  const fonts = fontsOf(store, projectId, doc)
  const logos = logoFiles(store, projectId)
  const built = builtTemplates(store, projectId, doc, fonts.css, logos.find(l => l.variant === 'primary')?.svg)
  const assets = { templates: built.links, logo: logos.find(l => l.variant === 'primary')?.svg, icons: iconAssets(store, projectId, doc), own: ownAssets(store, projectId, doc) }
  const files: { name: string, data: Buffer }[] = []
  const add = (name: string, data: string | Buffer) => files.push({ name: `branding/${name}`, data: Buffer.isBuffer(data) ? data : Buffer.from(data, 'utf8') })
  const notes: string[] = []
  add('brand.md', serializeDoc(doc))
  add('presentation.html', renderPresentation(doc, fonts, assets))
  try {
    add('style-guide.html', renderGuide(doc, fonts, assets))
  } catch (error) {
    if (!(error instanceof NotApproved)) throw error
    notes.push(`style-guide.html is not in this folder: the brand book is not approved yet (drafts: ${error.drafts.map(n => `D${n}`).join(', ')}).`)
  }
  add('brand.tokens.json', tokensJson(doc))
  add('brand.tokens.css', tokensCss(doc))
  if (assets.icons) add(`assets/icons/${assets.icons.licenceName}`, assets.icons.licenceText)
  else if (f.icons.some(i => i.source !== 'custom' && i.licence === 'open')) notes.push('The icon set is named in the pages, but its icons and licence text are not copied: choose the set on the icons page.')
  if (assets.own) {
    const files = assets.own.icons.map(i => ({ name: `${i.name}.svg`, text: i.svg }))
    for (const file of files) add(`assets/icons/${file.name}`, file.text)
    add('assets/icons/icons.svg', buildSprite(files))
    add('assets/icons/sheet.html', buildSheet({ brand: { name: f.name, language: f.language, colours: f.colours }, files }))
    notes.push('The own icons are a concept drawn by a model. A designer should finish them: optical corrections, a review at 16 and 32 px, and a check that no shape resembles a known mark.')
  }
  for (const file of built.files) add(`templates/${file.name}`, file.data)
  const office = built.files.some(x => officeMime(x.name))
  if (office && logos.some(l => l.variant === 'primary') && !markOf(store, projectId, doc)) notes.push('The Word and PowerPoint templates carry the name in letters, not the logo. Open the templates page as the owner, and download this folder again.')
  if (office && install) {
    for (const file of install.files) add(`templates/fonts/${file.name}`, file.data)
    if (install.files.length) add('templates/fonts/README.txt', INSTALL)
    if (install.missing.length) notes.push(`The Word and PowerPoint templates use ${install.missing.join(', ')}, which ${install.missing.length === 1 ? 'is' : 'are'} not in templates/fonts. Install from the maker of the font.`)
  }
  for (const file of reviewFiles(store, projectId)) add(file.name, file.data)
  for (const logo of logos) add(`assets/logo-${logo.variant}.svg`, logo.svg)
  if (logos.some(l => l.origin === 'drawn')) notes.push('The logo is a concept drawn by a model. A designer should finish it, and a trademark and domain check of the name has not been done. A wordmark in it relies on the heading font.')
  for (const font of f.fonts) {
    if (font.licence !== 'open') continue
    const file = store.getFile(projectId, 'font', font.role)
    const licence = store.getFile(projectId, 'font-licence', font.role)
    if (!file) {
      notes.push(`${font.family}: no font file was added.`)
      continue
    }
    add(`assets/fonts/${file.name}`, file.data)
    if (licence) add(`assets/fonts/${licence.name}`, licence.data)
    else notes.push(`${font.family}: the file is in the folder without a licence text. Add the text the font came with before you share it.`)
  }
  for (const n of fonts.notes) if (!n.embedded && n.why?.startsWith('no licence')) notes.push(`${n.family} is not embedded in the HTML files: ${n.why}.`)
  if (notes.length) add('README.txt', `Blazonry made this folder from the brand book of ${f.name}, version ${f.version} (${f.status}).\n\nNot complete:\n${notes.map(n => `- ${n}`).join('\n')}\n`)
  return { file: zip(files), name: `branding-${slug(f.name)}-v${f.version}.zip`, notes }
}

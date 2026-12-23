import { addDecision, approveDecisions, setList, setScalar, skeleton } from '../../server/interview/brand'

// A full book, one or two decisions in every section, with colours and fonts, in the language asked for.
export function fullBook(language: 'en' | 'nl' | 'fr', approved: boolean) {
  const doc = skeleton('Bike shop', language)
  const lines: [string, string][] = [
    ['Purpose', 'We repair bikes that can be saved & keep them on the road.'], ['Purpose', 'Success: 60% of customers come back <twice>.'],
    ['Audience', 'City cyclists in Ghent who ride every day.'], ['Positioning', 'The workshop that quotes the repair first.'],
    ['Personality and tone', 'Plain, warm, never more than 20 words a sentence.'], ['Core message', 'Repair first, then replace.'],
    ['Rules', 'No exclamation marks.'], ['Naming', 'Bike shop, always two words.'], ['Logo', 'A wordmark only.'],
    ['Colour', 'Ink on paper, rust for one action per page.'], ['Type', 'One serif for headings, one sans for text.'], ['Imagery', 'Real bikes, never stock.']
  ]
  lines.forEach(([section, text], i) => addDecision(doc, section, text, i + 1))
  setList(doc, 'colours', [{ role: 'background', name: 'Paper', hex: '#F6F1E7' }, { role: 'text', name: 'Ink', hex: '#1D1B16' }, { role: 'primary', name: 'Rust', hex: '#9C3D1B' }, { role: 'accent', name: 'Straw', hex: '#E3B02D' }])
  setList(doc, 'fonts', [{ role: 'heading', family: 'Fraunces', licence: 'open', fallback: 'serif' }, { role: 'body', family: 'Inter', licence: 'open', fallback: 'sans-serif' }])
  if (approved) approveDecisions(doc, 'all')
  return doc
}

export const withIcons = (doc: ReturnType<typeof fullBook>) => {
  setList(doc, 'icons', [{ set: 'Heroicons', source: 'https://github.com/tailwindlabs/heroicons', licence: 'open', size: '24', stroke: '1.5' }])
  setScalar(doc, 'logo_status', 'concept')
  setList(doc, 'logo', [{ variant: 'primary', path: 'assets/logo.svg' }])
  return doc
}

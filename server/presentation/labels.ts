import { typeset } from '../interview/typeset'
import { layerLabels } from './review-layer.generated'

// The words the presentation adds around the decisions, in the language of the brand book. The labels of the feedback
// layer come from the branding plugin (English, Dutch); the French ones are ours.
export type Lang = 'en' | 'nl' | 'fr'

export const FRENCH_LAYER: Record<string, string> = {
  give: 'Donner un retour', feedback: 'Retour', prev: 'Précédent', next: 'Suivant', close: 'Fermer', change: 'Texte proposé',
  restore: 'Rétablir l’original', agree: 'D’accord', remove: 'Supprimer cette décision', comment: 'Commentaire',
  slideComment: 'Commentaire sur cette diapositive', name: 'Votre nom', general: 'Commentaire général', download: 'Télécharger le retour',
  send: 'Nom et téléchargement', open: 'Ouvrir un retour', proposal: 'proposition', removeMark: 'proposition : supprimer',
  earlier: 'Vous l’avez écrit sur un texte antérieur :', closed: 'Cette décision est désormais approuvée. Vous aviez écrit :',
  useMine: 'L’utiliser sur le nouveau texte', discard: 'L’écarter', needName: 'Indiquez votre nom avant de télécharger.',
  badFile: 'Ce fichier n’est pas un retour sur cette marque.', replaceConfirm: 'Ouvrir ce fichier remplace ce que vous avez saisi ici. Continuer ?',
  noStorage: 'Ce navigateur ne conserve pas votre saisie. Téléchargez votre retour avant de fermer la page.'
}

// The page escapes its own words, with the French spaces; the layer gets its words as data, so they are set here.
const FRENCH_SET = Object.fromEntries(Object.entries(FRENCH_LAYER).map(([key, text]) => [key, typeset(text)]))
export const layerLabelsFor = (lang: Lang): Record<string, string> => lang === 'fr' ? FRENCH_SET : layerLabels[lang]!

export const WORDS = {
  en: {
    skip: 'Skip to the decisions', who: '{name} · brand proposal', eyebrow: 'Brand proposal · version {version}',
    draft: 'Draft, not yet approved', approved: 'Approved, version {version}', count: '{count} decisions',
    lead: 'For the owners. This proposal shows every decision of the brand and ends with the list to approve.',
    logoNote: 'The name set in the heading font. The logo files are not part of this file.', logoConcept: 'The logo is a concept',
    why: 'Why', whyTitle: 'Why we exist, for whom, and where we stand', who3: 'Who we are', who3Title: 'The core message',
    name: 'Name and logo', nameTitle: 'What we are called', look: 'Colour, type, imagery', lookTitle: 'What it looks like',
    sound: 'How it sounds', soundTitle: 'Personality and tone', use: 'In use, and rules', useTitle: 'The rules we hold ourselves to',
    approval: 'Approval', approvalTitle: 'Every decision, to approve', toDecide: 'To decide', to: 'to', noDecision: 'No decision yet.',
    colours: 'Colours', contrast: 'Contrast of every pair', pair: 'Pair', ratio: 'Ratio', allowed: 'Allowed use',
    any: 'Text at any size', large: 'Large text (24 px or more) and interface parts only', never: 'Never text, decoration only',
    embedded: 'Embedded in this file: {families}.', type: 'Type', specimen: 'Aa Bb Cc 0123456789', licence: 'Licence', notEmbedded: 'The fonts are not embedded in this file. A device without {families} shows a system font of the same kind.',
    icons: 'Icons: {set}, {licence}, {source}', ownIcons: 'Own icons: a concept drawn from the brand book. A designer should finish them.', example: 'Example sentences and mock-ups join the style guide, once the brand is approved. They are outside this approval.',
    section: 'Section', status: 'Status', statusDraft: 'draft', statusApproved: 'approved',
    how: 'Approving happens in Blazonry, by the owners. To propose a change, use “{give}” in this page, download the file and send it back to the owner. The file approves nothing by itself.',
    prev: 'Previous slide', next: 'Next slide', slides: 'Slides', progress: 'Progress'
  },
  nl: {
    skip: 'Ga naar de besluiten', who: '{name} · merkvoorstel', eyebrow: 'Merkvoorstel · versie {version}',
    draft: 'Concept, nog niet goedgekeurd', approved: 'Goedgekeurd, versie {version}', count: '{count} besluiten',
    lead: 'Voor de eigenaars. Dit voorstel toont elk besluit van het merk en eindigt met de lijst om goed te keuren.',
    logoNote: 'De naam in het lettertype van de koppen. De logobestanden zitten niet in dit bestand.', logoConcept: 'Het logo is een concept',
    why: 'Waarom', whyTitle: 'Waarom we bestaan, voor wie, en waar we staan', who3: 'Wie we zijn', who3Title: 'De kernboodschap',
    name: 'Naam en logo', nameTitle: 'Hoe we heten', look: 'Kleur, letter, beeld', lookTitle: 'Hoe het eruitziet',
    sound: 'Hoe het klinkt', soundTitle: 'Persoonlijkheid en toon', use: 'In gebruik, en regels', useTitle: 'De regels waar we ons aan houden',
    approval: 'Goedkeuring', approvalTitle: 'Elk besluit, om goed te keuren', toDecide: 'Te beslissen', to: 'tot', noDecision: 'Nog geen besluit.',
    colours: 'Kleuren', contrast: 'Contrast van elk paar', pair: 'Paar', ratio: 'Verhouding', allowed: 'Toegestaan gebruik',
    any: 'Tekst in elke grootte', large: 'Alleen grote tekst (24 px of meer) en onderdelen van de interface', never: 'Nooit tekst, alleen decoratie',
    embedded: 'In dit bestand ingesloten: {families}.', type: 'Letter', specimen: 'Aa Bb Cc 0123456789', licence: 'Licentie', notEmbedded: 'De lettertypen zitten niet in dit bestand. Een toestel zonder {families} toont een systeemlettertype van dezelfde soort.',
    icons: 'Icons: {set}, {licence}, {source}', ownIcons: 'Eigen iconen: een concept, getekend uit het merkboek. Een ontwerper moet ze afwerken.', example: 'Voorbeeldzinnen en mock-ups komen in de stijlgids, zodra het merk is goedgekeurd. Ze vallen buiten deze goedkeuring.',
    section: 'Onderdeel', status: 'Status', statusDraft: 'concept', statusApproved: 'goedgekeurd',
    how: 'Goedkeuren gebeurt in Blazonry, door de eigenaars. Wil je iets wijzigen, gebruik dan “{give}” in deze pagina, download het bestand en stuur het terug naar de eigenaar. Het bestand keurt zelf niets goed.',
    prev: 'Vorige slide', next: 'Volgende slide', slides: 'Slides', progress: 'Voortgang'
  },
  fr: {
    skip: 'Aller aux décisions', who: '{name} · proposition de marque', eyebrow: 'Proposition de marque · version {version}',
    draft: 'Brouillon, pas encore approuvé', approved: 'Approuvé, version {version}', count: '{count} décisions',
    lead: 'Pour les propriétaires. Cette proposition montre chaque décision de la marque et se termine par la liste à approuver.',
    logoNote: 'Le nom dans la police des titres. Les fichiers du logo ne font pas partie de ce fichier.', logoConcept: 'Le logo est un concept',
    why: 'Pourquoi', whyTitle: 'Pourquoi nous existons, pour qui, et où nous en sommes', who3: 'Qui nous sommes', who3Title: 'Le message central',
    name: 'Nom et logo', nameTitle: 'Comment nous nous appelons', look: 'Couleur, typo, images', lookTitle: 'À quoi cela ressemble',
    sound: 'Comment cela sonne', soundTitle: 'Personnalité et ton', use: 'À l’usage, et règles', useTitle: 'Les règles que nous nous imposons',
    approval: 'Approbation', approvalTitle: 'Chaque décision, à approuver', toDecide: 'À décider', to: 'à', noDecision: 'Aucune décision pour l’instant.',
    colours: 'Couleurs', contrast: 'Contraste de chaque paire', pair: 'Paire', ratio: 'Rapport', allowed: 'Usage permis',
    any: 'Texte de toute taille', large: 'Grand texte (24 px ou plus) et éléments d’interface seulement', never: 'Jamais du texte, décoration seulement',
    embedded: 'Intégrées à ce fichier : {families}.', type: 'Typographie', specimen: 'Aa Bb Cc 0123456789', licence: 'Licence', notEmbedded: 'Les polices ne sont pas intégrées à ce fichier. Un appareil sans {families} affiche une police système du même genre.',
    icons: 'Icônes : {set}, {licence}, {source}', ownIcons: 'Icônes propres : un concept dessiné à partir du livre de marque. Un designer doit les terminer.', example: 'Les phrases d’exemple et les maquettes rejoignent le guide de style, une fois la marque approuvée. Elles sont hors de cette approbation.',
    section: 'Rubrique', status: 'Statut', statusDraft: 'brouillon', statusApproved: 'approuvé',
    how: 'L’approbation se fait dans Blazonry, par les propriétaires. Pour proposer un changement, utilisez « {give} » dans cette page, téléchargez le fichier et renvoyez-le au propriétaire. Le fichier n’approuve rien par lui-même.',
    prev: 'Diapositive précédente', next: 'Diapositive suivante', slides: 'Diapositives', progress: 'Progression'
  }
} as const

export const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k) => String(values[k] ?? ''))

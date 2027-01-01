import type { Lang } from './labels'

// The words the style guide adds around the decisions. Questions of the checklist follow `references/checklist.md` of the
// branding plugin: one yes/no question per decision, by the section it sits in.
export const GUIDE = {
  en: {
    skip: 'Skip to the content', title: '{name} style guide · v{version}', nav: 'Sections', approved: 'Approved, version {version}',
    ids: { essence: 'The brand', voice: 'Voice', logo: 'Name and logo', colour: 'Colour', type: 'Type', imagery: 'Imagery', applications: 'Applications', checklist: 'Is this on-brand?', governance: 'Governance' },
    noDecision: 'No decision.', voiceExamples: 'Example sentences are not part of this guide. The decisions above are the rules.',
    noLogo: 'No logo file is part of this guide yet.', rgb: 'RGB', copy: 'Copy the hex value', copied: 'Copied', contrast: 'Contrast of every pair', pair: 'Pair', ratio: 'Ratio', grade: 'Use',
    any: 'Text at any size', large: 'Large text (24 px or more) and interface parts only', never: 'Not a text pair, decoration only',
    swatches: 'Colours', specimen: 'Aa Bb Cc 0123456789', licence: 'Licence', frame: 'Frame in the decided ratio: see the decision above.',
    iconsTitle: 'Icons', iconGrid: 'Grid: {size} px.', iconStroke: 'Stroke: {stroke} px.', iconNever: 'Never stretch an icon, fill it, or change its stroke.', iconLine: 'Icons: {set}, {licence}, {source}', ownIcons: 'Own icons: a concept drawn from the brand book. A designer should finish them.',
    noTemplates: 'No templates are part of this guide yet.', templatesIntro: 'Templates made from this brand. Each file is an example to start from; its text is labelled example.',
    checkIntro: 'One question per decision. Answer yes or no for the piece in front of you. Nothing is saved.',
    q: {
      'Purpose': 'Does the piece serve the purpose in {d}?', 'Audience': 'Does the piece speak to the audience in {d}?', 'Positioning': 'Does the piece make only claims that the proof in {d} backs?',
      'Personality and tone': 'Does the text follow {d}: sentence length, the person addressed, the words used?', 'Core message': 'Is the core line of {d} present and spelled exactly?',
      'Rules': 'Does the piece obey the rule {d}, with its exception?', 'Naming': 'Is the name spelled exactly as {d} says?', 'Logo': 'Does the logo follow {d}: variant, clear space, minimum size, allowed ground?',
      'Colour': 'Does the piece use only palette colours, as {d} allows?', 'Type': 'Does the piece use the brand fonts, as {d} allows?', 'Imagery': 'Does the imagery follow {d}: subject, ratio, count?'
    },
    govern: 'This file is made from the approved brand book, version {version}. A change goes through the interview in Blazonry and a new approval, never by hand in this file. After a change, make the file again.',
    changes: 'Changes', noChanges: 'No change since the first approval.'
  },
  nl: {
    skip: 'Ga naar de inhoud', title: '{name} stijlgids · v{version}', nav: 'Onderdelen', approved: 'Goedgekeurd, versie {version}',
    ids: { essence: 'Het merk', voice: 'Stem', logo: 'Naam en logo', colour: 'Kleur', type: 'Letter', imagery: 'Beeld', applications: 'Toepassingen', checklist: 'Is dit op merk?', governance: 'Beheer' },
    noDecision: 'Geen besluit.', voiceExamples: 'Voorbeeldzinnen horen niet bij deze gids. De besluiten hierboven zijn de regels.',
    noLogo: 'Er zit nog geen logobestand in deze gids.', rgb: 'RGB', copy: 'Kopieer de hexwaarde', copied: 'Gekopieerd', contrast: 'Contrast van elk paar', pair: 'Paar', ratio: 'Verhouding', grade: 'Gebruik',
    any: 'Tekst in elke grootte', large: 'Alleen grote tekst (24 px of meer) en onderdelen van de interface', never: 'Geen tekstpaar, alleen decoratie',
    swatches: 'Kleuren', specimen: 'Aa Bb Cc 0123456789', licence: 'Licentie', frame: 'Kader in de gekozen verhouding: zie het besluit hierboven.',
    iconsTitle: 'Iconen', iconGrid: 'Raster: {size} px.', iconStroke: 'Lijndikte: {stroke} px.', iconNever: 'Rek een icoon nooit op, vul het niet en wijzig de lijndikte niet.', iconLine: 'Icons: {set}, {licence}, {source}', ownIcons: 'Eigen iconen: een concept, getekend uit het merkboek. Een ontwerper moet ze afwerken.',
    noTemplates: 'Er zitten nog geen templates in deze gids.', templatesIntro: 'Templates gemaakt uit dit merk. Elk bestand is een voorbeeld om mee te beginnen; de tekst is als voorbeeld gelabeld.',
    checkIntro: 'Eén vraag per besluit. Antwoord ja of nee voor het stuk dat je voor je hebt. Er wordt niets bewaard.',
    q: {
      'Purpose': 'Dient het stuk het doel uit {d}?', 'Audience': 'Spreekt het stuk het publiek uit {d} aan?', 'Positioning': 'Doet het stuk alleen beweringen die het bewijs in {d} staaft?',
      'Personality and tone': 'Volgt de tekst {d}: zinslengte, de aangesproken persoon, de gebruikte woorden?', 'Core message': 'Staat de kernzin uit {d} erin, precies zo gespeld?',
      'Rules': 'Houdt het stuk zich aan regel {d}, met de uitzondering?', 'Naming': 'Is de naam precies gespeld zoals {d} zegt?', 'Logo': 'Volgt het logo {d}: variant, vrije ruimte, minimumgrootte, toegelaten ondergrond?',
      'Colour': 'Gebruikt het stuk alleen kleuren uit het palet, zoals {d} toelaat?', 'Type': 'Gebruikt het stuk de lettertypen van het merk, zoals {d} toelaat?', 'Imagery': 'Volgt het beeld {d}: onderwerp, verhouding, aantal?'
    },
    govern: 'Dit bestand is gemaakt uit het goedgekeurde merkboek, versie {version}. Een wijziging loopt via het interview in Blazonry en een nieuwe goedkeuring, nooit met de hand in dit bestand. Maak het bestand opnieuw na een wijziging.',
    changes: 'Wijzigingen', noChanges: 'Geen wijziging sinds de eerste goedkeuring.'
  },
  fr: {
    skip: 'Aller au contenu', title: '{name} guide de style · v{version}', nav: 'Rubriques', approved: 'Approuvé, version {version}',
    ids: { essence: 'La marque', voice: 'Voix', logo: 'Nom et logo', colour: 'Couleur', type: 'Typographie', imagery: 'Images', applications: 'Applications', checklist: 'Est-ce conforme à la marque ?', governance: 'Gouvernance' },
    noDecision: 'Aucune décision.', voiceExamples: 'Les phrases d’exemple ne font pas partie de ce guide. Les décisions ci-dessus sont les règles.',
    noLogo: 'Aucun fichier de logo ne fait encore partie de ce guide.', rgb: 'RVB', copy: 'Copier la valeur hexadécimale', copied: 'Copié', contrast: 'Contraste de chaque paire', pair: 'Paire', ratio: 'Rapport', grade: 'Usage',
    any: 'Texte de toute taille', large: 'Grand texte (24 px ou plus) et éléments d’interface seulement', never: 'Pas une paire de texte, décoration seulement',
    swatches: 'Couleurs', specimen: 'Aa Bb Cc 0123456789', licence: 'Licence', frame: 'Cadre au rapport décidé : voir la décision ci-dessus.',
    iconsTitle: 'Icônes', iconGrid: 'Grille : {size} px.', iconStroke: 'Trait : {stroke} px.', iconNever: 'N’étirez jamais une icône, ne la remplissez pas, ne changez pas son trait.', iconLine: 'Icônes : {set}, {licence}, {source}', ownIcons: 'Icônes propres : un concept dessiné à partir du livre de marque. Un designer doit les terminer.',
    noTemplates: 'Aucun modèle ne fait encore partie de ce guide.', templatesIntro: 'Modèles faits à partir de cette marque. Chaque fichier est un exemple pour commencer ; son texte est marqué exemple.',
    checkIntro: 'Une question par décision. Répondez oui ou non pour la pièce que vous avez sous les yeux. Rien n’est enregistré.',
    q: {
      'Purpose': 'La pièce sert-elle la raison d’être de {d} ?', 'Audience': 'La pièce s’adresse-t-elle au public de {d} ?', 'Positioning': 'La pièce n’avance-t-elle que ce que la preuve de {d} soutient ?',
      'Personality and tone': 'Le texte suit-il {d} : longueur des phrases, personne interpellée, mots employés ?', 'Core message': 'La phrase centrale de {d} est-elle présente et orthographiée exactement ?',
      'Rules': 'La pièce respecte-t-elle la règle {d}, avec son exception ?', 'Naming': 'Le nom est-il orthographié exactement comme le dit {d} ?', 'Logo': 'Le logo suit-il {d} : variante, zone de protection, taille minimale, fond permis ?',
      'Colour': 'La pièce n’utilise-t-elle que des couleurs de la palette, comme {d} le permet ?', 'Type': 'La pièce utilise-t-elle les polices de la marque, comme {d} le permet ?', 'Imagery': 'L’image suit-elle {d} : sujet, rapport, nombre ?'
    },
    govern: 'Ce fichier est fait à partir du livre de marque approuvé, version {version}. Un changement passe par l’entretien dans Blazonry et une nouvelle approbation, jamais à la main dans ce fichier. Refaites le fichier après un changement.',
    changes: 'Changements', noChanges: 'Aucun changement depuis la première approbation.'
  }
} as const satisfies Record<Lang, unknown>

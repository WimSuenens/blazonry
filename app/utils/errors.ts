// The sentences the server answers with, in Dutch and French. The server speaks English; the app shows the sentence of the
// language the person reads. Sentences with a name or a number inside, and the reasons they hold, are in `error-patterns.ts`.
// tests/unit/locales.test.ts checks that every sentence of the server is in one of the two, and that these follow the brand's copy rules.
import { PATTERNS } from './error-patterns'

export const ERRORS: Record<'nl' | 'fr', Record<string, string>> = {
  nl: {
    'Something went wrong. Try again.': 'Er ging iets mis. Probeer het opnieuw.',
    'A logo file is at most 100 KB.': 'Een logobestand is hoogstens 100 KB.',
    'Add the text or the file to review.': 'Voeg de tekst of het bestand toe dat je wilt toetsen.',
    'Choose a font file.': 'Kies een lettertypebestand.',
    'Choose an SVG file.': 'Kies een SVG-bestand.',
    'Cross-site request refused': 'Verzoek van een andere site geweigerd',
    'Draw a logo after the interview has set the name and the colours.': 'Teken een logo nadat het interview de naam en de kleuren heeft vastgelegd.',
    'Draw icons after the interview has set the name and the colours.': 'Teken iconen nadat het interview de naam en de kleuren heeft vastgelegd.',
    'Draw the concepts first.': 'Teken eerst de concepten.',
    'Invalid input': 'Ongeldige invoer',
    'Invalid run input': 'Ongeldige invoer voor de run',
    'Invitation not found': 'Uitnodiging niet gevonden',
    'No model key is set for you. Ask the admin.': 'Voor jou is geen modelsleutel ingesteld. Vraag het aan de beheerder.',
    'No such file.': 'Dat bestand bestaat niet.',
    'No such section.': 'Die sectie bestaat niet.',
    'No such source.': 'Die bron bestaat niet.',
    'Not allowed': 'Niet toegestaan',
    'Not found': 'Niet gevonden',
    'Only a font with an open licence takes a file. A licensed font is never copied into a file.': 'Alleen een lettertype met een open licentie neemt een bestand aan. Een lettertype met licentie wordt nooit in een bestand gekopieerd.',
    'Only the owner adds context.': 'Alleen de eigenaar voegt context toe.',
    'Only the owner adds feedback.': 'Alleen de eigenaar voegt feedback toe.',
    'Only the owner adds files.': 'Alleen de eigenaar voegt bestanden toe.',
    'The logo has changed. Open the page again.': 'Het logo is gewijzigd. Open de pagina opnieuw.',
    'This is not an image of the logo.': 'Dit is geen afbeelding van het logo.',
    'Only the owner can do this.': 'Alleen de eigenaar kan dit doen.',
    'Only the owner changes context.': 'Alleen de eigenaar wijzigt de context.',
    'Only the owner changes the language of the brand book.': 'Alleen de eigenaar wijzigt de taal van het merkboek.',
    'The brand book changed in the meantime. Ask for the translation again.': 'Het merkboek is intussen gewijzigd. Vraag de vertaling opnieuw.',
    'The model found nothing about the company in this document.': 'Het model vond in dit document niets over het bedrijf.',
    'Only the owner checks the brand book.': 'Alleen de eigenaar controleert het merkboek.',
    'The brand book changed in the meantime. Check it again.': 'Het merkboek is intussen gewijzigd. Controleer het opnieuw.',
    'Only the owner changes the brand book.': 'Alleen de eigenaar wijzigt het merkboek.',
    'Only the owner chooses templates.': 'Alleen de eigenaar kiest templates.',
    'Only the owner chooses the logo.': 'Alleen de eigenaar kiest het logo.',
    'Only the owner chooses the set.': 'Alleen de eigenaar kiest de set.',
    'Only the owner draws icons.': 'Alleen de eigenaar tekent iconen.',
    'Only the owner draws logo concepts.': 'Alleen de eigenaar tekent logoconcepten.',
    'Only the owner hands out sections.': 'Alleen de eigenaar draagt secties over.',
    'Only the owner has a piece reviewed.': 'Alleen de eigenaar laat een stuk toetsen.',
    'Only the owner imports a brand book.': 'Alleen de eigenaar importeert een merkboek.',
    'Only the owner keeps icons.': 'Alleen de eigenaar bewaart iconen.',
    'Only the owner measures a set.': 'Alleen de eigenaar meet een set.',
    'Only the owner reads feedback.': 'Alleen de eigenaar leest feedback.',
    'Only the owner removes a review.': 'Alleen de eigenaar verwijdert een review.',
    'Only the owner removes context.': 'Alleen de eigenaar verwijdert context.',
    'Only the owner removes feedback.': 'Alleen de eigenaar verwijdert feedback.',
    'Only the owner removes files.': 'Alleen de eigenaar verwijdert bestanden.',
    'Only the owner removes icons.': 'Alleen de eigenaar verwijdert iconen.',
    'Only the owner removes templates.': 'Alleen de eigenaar verwijdert templates.',
    'Only the owner removes the set.': 'Alleen de eigenaar verwijdert de set.',
    'Project not found': 'Project niet gevonden',
    'Set the colours in the interview first: a logo is checked against the palette.': 'Leg eerst de kleuren vast in het interview: een logo wordt aan het palet getoetst.',
    'Sign in first': 'Meld je eerst aan',
    'Tell us your name.': 'Geef je naam op.',
    'That concept is not there any more. Draw again.': 'Dat concept bestaat niet meer. Teken opnieuw.',
    'That layout does not exist for this template.': 'Die indeling bestaat niet voor deze template.',
    'That person is not a collaborator of this project.': 'Die persoon is geen medewerker van dit project.',
    'That template is not chosen, or the brand has a new version. Open the templates page.': 'Die template is niet gekozen, of het merk heeft een nieuwe versie. Open de templatepagina.',
    'The admin cannot disable itself.': 'De beheerder kan zichzelf niet uitschakelen.',
    'The brand book holds no decisions yet. Review a piece after the interview.': 'Het merkboek bevat nog geen beslissingen. Toets een stuk na het interview.',
    'The database does not answer.': 'De database antwoordt niet.',
    'The file is not a valid brand.md.': 'Het bestand is geen geldige brand.md.',
    'The grid and the stroke are decisions of the brand book.': 'Het raster en de lijndikte zijn beslissingen van het merkboek.',
    'The grid and the stroke are decisions of the brand book. Choose a library set first, or name the stroke in the Imagery decisions.': 'Het raster en de lijndikte zijn beslissingen van het merkboek. Kies eerst een bibliotheekset, of noem de lijndikte in de Imagery-beslissingen.',
    'The model did not answer. Try again in a minute.': 'Het model antwoordde niet. Probeer het over een minuut opnieuw.',
    'The passkey could not be verified.': 'De passkey kon niet worden gecontroleerd.',
    'The passkey request does not match this invitation.': 'Het passkey-verzoek hoort niet bij deze uitnodiging.',
    'The passkey request expired. Start again.': 'Het passkey-verzoek is verlopen. Begin opnieuw.',
    'The passkey request is not yours.': 'Dit passkey-verzoek is niet van jou.',
    'The setup token is not right.': 'Het setuptoken klopt niet.',
    'The variants are primary, mono and icon.': 'De varianten zijn primary, mono en icon.',
    'This account is not active.': 'Dit account is niet actief.',
    'This brand book already holds decisions. Confirm that you want to replace it.': 'Dit merkboek bevat al beslissingen. Bevestig dat je het wilt vervangen.',
    'This email address already has an account.': 'Dit e-mailadres heeft al een account.',
    'This installation already has an admin.': 'Deze installatie heeft al een beheerder.',
    'This invitation is not valid any more.': 'Deze uitnodiging is niet meer geldig.',
    'This passkey is not known here.': 'Deze passkey is hier niet bekend.',
    'This section is not yours to hand back.': 'Deze sectie kun je niet teruggeven.',
    'Too many attempts. Wait a minute.': 'Te veel pogingen. Wacht een minuut.',
    'User not found': 'Gebruiker niet gevonden',
    'You cannot remove your last passkey.': 'Je kunt je laatste passkey niet verwijderen.',
    'You read this project with the owner\'s permission. You cannot comment.': 'Je leest dit project met toestemming van de eigenaar. Je kunt niet reageren.',
    'You read this project with the owner\'s permission. You cannot interview.': 'Je leest dit project met toestemming van de eigenaar. Je kunt niet interviewen.'
  },
  fr: {
    'Something went wrong. Try again.': 'Une erreur s’est produite. Réessayez.',
    'A logo file is at most 100 KB.': 'Un fichier de logo fait 100 Ko au plus.',
    'Add the text or the file to review.': 'Ajoutez le texte ou le fichier à vérifier.',
    'Choose a font file.': 'Choisissez un fichier de police.',
    'Choose an SVG file.': 'Choisissez un fichier SVG.',
    'Cross-site request refused': 'Requête d’un autre site refusée',
    'Draw a logo after the interview has set the name and the colours.': 'Dessinez un logo après que l’entretien a fixé le nom et les couleurs.',
    'Draw icons after the interview has set the name and the colours.': 'Dessinez des icônes après que l’entretien a fixé le nom et les couleurs.',
    'Draw the concepts first.': 'Dessinez d’abord les concepts.',
    'Invalid input': 'Saisie non valide',
    'Invalid run input': 'Saisie non valide pour l’exécution',
    'Invitation not found': 'Invitation introuvable',
    'No model key is set for you. Ask the admin.': 'Aucune clé de modèle n’est définie pour vous. Demandez à l’administrateur.',
    'No such file.': 'Ce fichier n’existe pas.',
    'No such section.': 'Cette section n’existe pas.',
    'No such source.': 'Cette source n’existe pas.',
    'Not allowed': 'Non autorisé',
    'Not found': 'Introuvable',
    'Only a font with an open licence takes a file. A licensed font is never copied into a file.': 'Seule une police sous licence ouverte accepte un fichier. Une police sous licence n’est jamais copiée dans un fichier.',
    'Only the owner adds context.': 'Seul le propriétaire ajoute du contexte.',
    'Only the owner adds feedback.': 'Seul le propriétaire ajoute des retours.',
    'Only the owner adds files.': 'Seul le propriétaire ajoute des fichiers.',
    'The logo has changed. Open the page again.': 'Le logo a changé. Rouvrez la page.',
    'This is not an image of the logo.': 'Ce n’est pas une image du logo.',
    'Only the owner can do this.': 'Seul le propriétaire peut le faire.',
    'Only the owner changes context.': 'Seul le propriétaire modifie le contexte.',
    'Only the owner changes the language of the brand book.': 'Seul le propriétaire change la langue de la charte.',
    'The brand book changed in the meantime. Ask for the translation again.': 'La charte a changé entre-temps. Demandez à nouveau la traduction.',
    'The model found nothing about the company in this document.': 'Le modèle n’a rien trouvé sur l’entreprise dans ce document.',
    'Only the owner checks the brand book.': 'Seul le propriétaire vérifie la charte.',
    'The brand book changed in the meantime. Check it again.': 'La charte a changé entre-temps. Vérifiez-la à nouveau.',
    'Only the owner changes the brand book.': 'Seul le propriétaire modifie le livre de marque.',
    'Only the owner chooses templates.': 'Seul le propriétaire choisit les modèles.',
    'Only the owner chooses the logo.': 'Seul le propriétaire choisit le logo.',
    'Only the owner chooses the set.': 'Seul le propriétaire choisit le jeu.',
    'Only the owner draws icons.': 'Seul le propriétaire dessine les icônes.',
    'Only the owner draws logo concepts.': 'Seul le propriétaire dessine les concepts de logo.',
    'Only the owner hands out sections.': 'Seul le propriétaire confie des sections.',
    'Only the owner has a piece reviewed.': 'Seul le propriétaire fait vérifier une pièce.',
    'Only the owner imports a brand book.': 'Seul le propriétaire importe une charte.',
    'Only the owner keeps icons.': 'Seul le propriétaire conserve les icônes.',
    'Only the owner measures a set.': 'Seul le propriétaire mesure un jeu.',
    'Only the owner reads feedback.': 'Seul le propriétaire lit les retours.',
    'Only the owner removes a review.': 'Seul le propriétaire supprime une revue.',
    'Only the owner removes context.': 'Seul le propriétaire supprime le contexte.',
    'Only the owner removes feedback.': 'Seul le propriétaire supprime les retours.',
    'Only the owner removes files.': 'Seul le propriétaire supprime des fichiers.',
    'Only the owner removes icons.': 'Seul le propriétaire supprime les icônes.',
    'Only the owner removes templates.': 'Seul le propriétaire supprime les modèles.',
    'Only the owner removes the set.': 'Seul le propriétaire supprime le jeu.',
    'Project not found': 'Projet introuvable',
    'Set the colours in the interview first: a logo is checked against the palette.': 'Fixez d’abord les couleurs dans l’entretien : un logo est vérifié selon la palette.',
    'Sign in first': 'Connectez-vous d’abord',
    'Tell us your name.': 'Indiquez votre nom.',
    'That concept is not there any more. Draw again.': 'Ce concept n’existe plus. Dessinez à nouveau.',
    'That layout does not exist for this template.': 'Cette mise en page n’existe pas pour ce modèle.',
    'That person is not a collaborator of this project.': 'Cette personne ne collabore pas à ce projet.',
    'That template is not chosen, or the brand has a new version. Open the templates page.': 'Ce modèle n’est pas choisi, ou la marque a une nouvelle version. Ouvrez la page des modèles.',
    'The admin cannot disable itself.': 'L’administrateur ne peut pas se désactiver.',
    'The brand book holds no decisions yet. Review a piece after the interview.': 'La charte ne contient encore aucune décision. Vérifiez une pièce après l’entretien.',
    'The database does not answer.': 'La base de données ne répond pas.',
    'The file is not a valid brand.md.': 'Le fichier n’est pas un brand.md valide.',
    'The grid and the stroke are decisions of the brand book.': 'La grille et le trait sont des décisions de la charte.',
    'The grid and the stroke are decisions of the brand book. Choose a library set first, or name the stroke in the Imagery decisions.': 'La grille et le trait sont des décisions de la charte. Choisissez d’abord un jeu de bibliothèque, ou nommez le trait dans les décisions Imagery.',
    'The model did not answer. Try again in a minute.': 'Le modèle n’a pas répondu. Réessayez dans une minute.',
    'The passkey could not be verified.': 'La clé d’accès n’a pas pu être vérifiée.',
    'The passkey request does not match this invitation.': 'La demande de clé d’accès ne correspond pas à cette invitation.',
    'The passkey request expired. Start again.': 'La demande de clé d’accès a expiré. Recommencez.',
    'The passkey request is not yours.': 'Cette demande de clé d’accès n’est pas la vôtre.',
    'The setup token is not right.': 'Le jeton d’installation n’est pas correct.',
    'The variants are primary, mono and icon.': 'Les variantes sont primary, mono et icon.',
    'This account is not active.': 'Ce compte n’est pas actif.',
    'This brand book already holds decisions. Confirm that you want to replace it.': 'Cette charte contient déjà des décisions. Confirmez que vous voulez la remplacer.',
    'This email address already has an account.': 'Cette adresse e-mail a déjà un compte.',
    'This installation already has an admin.': 'Cette installation a déjà un administrateur.',
    'This invitation is not valid any more.': 'Cette invitation n’est plus valable.',
    'This passkey is not known here.': 'Cette clé d’accès n’est pas connue ici.',
    'This section is not yours to hand back.': 'Cette section n’est pas à vous de la rendre.',
    'Too many attempts. Wait a minute.': 'Trop de tentatives. Attendez une minute.',
    'User not found': 'Utilisateur introuvable',
    'You cannot remove your last passkey.': 'Vous ne pouvez pas supprimer votre dernière clé d’accès.',
    'You read this project with the owner\'s permission. You cannot comment.': 'Vous lisez ce projet avec l’autorisation du propriétaire. Vous ne pouvez pas commenter.',
    'You read this project with the owner\'s permission. You cannot interview.': 'Vous lisez ce projet avec l’accord du propriétaire. Vous ne pouvez pas mener l’entretien.'
  }
}

const READ = PATTERNS.map(([en, nl, fr]) => {
  const names: string[] = []
  const source = en.split(/(\{\w+\})/).map((part) => {
    const name = /^\{(\w+)\}$/.exec(part)?.[1]
    if (!name) return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    names.push(name)
    // One part never reaches past a semicolon: that is where the next reason starts.
    return name === 'why' ? '([\\s\\S]+)' : '([^;]+?)'
  }).join('')
  return { en: new RegExp(`^${source}$`), names, nl, fr }
})

// What the server said, in the language of the page. `section` says the name of a section. What is not known stays as it is.
export function serverText(said: string, locale: string, section: (heading: string) => string = s => s): string {
  if (locale !== 'nl' && locale !== 'fr') return said
  return sentence(said, locale, section) ?? said
}

function sentence(said: string, locale: 'nl' | 'fr', section: (heading: string) => string): string | null {
  const fixed = ERRORS[locale][said]
  if (fixed) return fixed
  for (const pattern of READ) {
    const found = pattern.en.exec(said)
    if (!found) continue
    const values = Object.fromEntries(pattern.names.map((name, i) => {
      const value = found[i + 1]!
      return [name, name === 'why' ? reasons(value, locale, section) : name === 'section' ? section(value) : value]
    }))
    return pattern[locale].replace(/\{(\w+)\}/g, (_, name: string) => values[name] ?? '')
  }
  return null
}

// Reasons are joined with a semicolon, and a reason can hold one itself: the longest run that is a known sentence wins.
function reasons(said: string, locale: 'nl' | 'fr', section: (heading: string) => string): string {
  const parts = said.split('; ')
  const out: string[] = []
  for (let from = 0; from < parts.length;) {
    let to = parts.length
    let text: string | null = null
    for (; to > from && text === null; to--) text = sentence(parts.slice(from, to).join('; '), locale, section)
    out.push(text ?? parts[from]!)
    from = text === null ? from + 1 : to + 1
  }
  return out.join('; ')
}

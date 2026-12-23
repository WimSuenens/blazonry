import type { Lang } from '../presentation/labels'

// The words of a review report, in the language of the brand book. The findings quote the piece and the decisions as they
// are; these are the sentences the app writes around them.
export interface ReviewWords {
  heading: string
  piece: string
  book: string
  draftDecision: string
  noModel: string
  severity: Record<'blocker' | 'major' | 'minor' | 'polish', string>
  verdict: Record<'pass' | 'fail' | 'not-testable', string>
  evidence: string
  fix: string
  coverage: string
  beyond: string
  findings: string
  none: string
  summary: (counts: string, tested: number, total: number) => string
  sectionLine: (section: string, found: number, passed: number, notTested: number) => string
  coreMissing: string
  coreFix: (line: string) => string
  nameWrong: (name: string) => string
  nameFix: (name: string) => string
  colours: string
  coloursFix: (list: string) => string
  fonts: string
  fontsFix: (list: string) => string
  sentences: (n: number, max: number) => string
  sentencesFix: (max: number) => string
  exclamation: (n: number) => string
  exclamationFix: string
  logo: string
  logoFix: string
  reasons: Record<'noModel' | 'notRendered' | 'noText' | 'noColours' | 'fontsHtmlOnly' | 'logoFile' | 'nameAbsent' | 'unreadable' | 'noEvidence' | 'judgedOnText' | 'truncated', string>
}

export const REVIEW_WORDS: Record<Lang, ReviewWords> = {
  en: {
    heading: 'Brand review', piece: 'Piece', book: 'Brand book', draftDecision: 'draft decision', noModel: 'No model was used: the decisions that need reading are not tested.',
    severity: { blocker: 'blocker', major: 'major', minor: 'minor', polish: 'polish' },
    verdict: { 'pass': 'pass', 'fail': 'fail', 'not-testable': 'not testable' },
    evidence: 'Evidence', fix: 'Fix', coverage: 'Coverage', beyond: 'Beyond fixes', findings: 'Findings', none: 'No decision is broken in what could be tested.',
    summary: (counts, tested, total) => `${counts}. ${tested} of ${total} decisions were tested.`,
    sectionLine: (s, f, p, n) => `${s}: ${f} finding${f === 1 ? '' : 's'}, ${p} passed, ${n} not testable`,
    coreMissing: 'The core line is missing, or not spelled exactly as decided.', coreFix: line => `Put the core line in, spelled exactly: “${line}”.`,
    nameWrong: name => `The name is not spelled as decided (“${name}”).`, nameFix: name => `Write the name exactly as “${name}”.`,
    colours: 'A colour outside the palette, or one that cannot be checked.', coloursFix: list => `Use only the palette colours, as hex: ${list}.`,
    fonts: 'A font outside the brand fonts leads a font-family.', fontsFix: list => `Start every font-family with a brand font: ${list}.`,
    sentences: (n, max) => `${n} sentence${n === 1 ? '' : 's'} run past ${max} words.`, sentencesFix: max => `Cut each to ${max} words or fewer.`,
    exclamation: n => `The piece has ${n} exclamation mark${n === 1 ? '' : 's'}.`, exclamationFix: 'End the sentence with a full stop.',
    logo: 'The logo file breaks the logo checks.', logoFix: 'Fix each point named and check the file again.',
    reasons: { noModel: 'no model was used to read the piece', notRendered: 'the piece was not rendered, so shares, contrast and placement are not measured', noText: 'the piece holds no text', noColours: 'the piece names no colours', fontsHtmlOnly: 'fonts are read only in an HTML file', logoFile: 'the logo is judged only when the file is marked as the logo', nameAbsent: 'the name does not appear in the piece', unreadable: 'the answer of the model could not be read', noEvidence: 'the model quoted nothing that is in the piece, so its finding is not kept', judgedOnText: 'only the text of the piece was read', truncated: 'the model read only the first part of the piece' }
  },
  nl: {
    heading: 'Merkreview', piece: 'Stuk', book: 'Merkboek', draftDecision: 'concept-besluit', noModel: 'Er is geen model gebruikt: de besluiten die gelezen moeten worden zijn niet getest.',
    severity: { blocker: 'blokkerend', major: 'zwaar', minor: 'licht', polish: 'verfijning' },
    verdict: { 'pass': 'geslaagd', 'fail': 'gefaald', 'not-testable': 'niet testbaar' },
    evidence: 'Bewijs', fix: 'Oplossing', coverage: 'Dekking', beyond: 'Meer dan oplossen', findings: 'Bevindingen', none: 'In wat getest kon worden is geen besluit geschonden.',
    summary: (counts, tested, total) => `${counts}. ${tested} van ${total} besluiten zijn getest.`,
    sectionLine: (s, f, p, n) => `${s}: ${f} bevinding${f === 1 ? '' : 'en'}, ${p} geslaagd, ${n} niet testbaar`,
    coreMissing: 'De kernzin ontbreekt, of staat er niet precies zoals besloten.', coreFix: line => `Zet de kernzin erin, precies zo gespeld: “${line}”.`,
    nameWrong: name => `De naam is niet gespeld zoals besloten (“${name}”).`, nameFix: name => `Schrijf de naam precies als “${name}”.`,
    colours: 'Een kleur buiten het palet, of een kleur die niet te controleren is.', coloursFix: list => `Gebruik alleen de kleuren van het palet, als hex: ${list}.`,
    fonts: 'Een lettertype buiten de merkfonts staat vooraan in een font-family.', fontsFix: list => `Begin elke font-family met een merkfont: ${list}.`,
    sentences: (n, max) => `${n} ${n === 1 ? 'zin is' : 'zinnen zijn'} langer dan ${max} woorden.`, sentencesFix: max => `Kort elke zin in tot ${max} woorden of minder.`,
    exclamation: n => `Het stuk heeft ${n} uitroepteken${n === 1 ? '' : 's'}.`, exclamationFix: 'Eindig de zin met een punt.',
    logo: 'Het logobestand haalt de logochecks niet.', logoFix: 'Los elk genoemd punt op en controleer het bestand opnieuw.',
    reasons: { noModel: 'er is geen model gebruikt om het stuk te lezen', notRendered: 'het stuk is niet weergegeven, dus aandelen, contrast en plaatsing zijn niet gemeten', noText: 'het stuk bevat geen tekst', noColours: 'het stuk noemt geen kleuren', fontsHtmlOnly: 'lettertypes worden alleen in een HTML-bestand gelezen', logoFile: 'het logo wordt alleen beoordeeld als het bestand als logo is aangeduid', nameAbsent: 'de naam komt in het stuk niet voor', unreadable: 'het antwoord van het model was niet te lezen', noEvidence: 'het model citeerde niets dat in het stuk staat, dus de bevinding is niet bewaard', judgedOnText: 'alleen de tekst van het stuk is gelezen', truncated: 'het model las alleen het eerste deel van het stuk' }
  },
  fr: {
    heading: 'Revue de marque', piece: 'Pièce', book: 'Charte', draftDecision: 'décision en brouillon', noModel: 'Aucun modèle n’a été utilisé : les décisions qui demandent une lecture ne sont pas testées.',
    severity: { blocker: 'bloquant', major: 'majeur', minor: 'mineur', polish: 'finition' },
    verdict: { 'pass': 'conforme', 'fail': 'non conforme', 'not-testable': 'non testable' },
    evidence: 'Preuve', fix: 'Correction', coverage: 'Couverture', beyond: 'Au-delà des corrections', findings: 'Constats', none: 'Aucune décision n’est enfreinte dans ce qui a pu être testé.',
    summary: (counts, tested, total) => `${counts}. ${tested} décisions sur ${total} ont été testées.`,
    sectionLine: (s, f, p, n) => `${s} : ${f} constat${f === 1 ? '' : 's'}, ${p} conforme${p === 1 ? '' : 's'}, ${n} non testable${n === 1 ? '' : 's'}`,
    coreMissing: 'La ligne clé est absente, ou n’est pas écrite exactement comme décidé.', coreFix: line => `Ajoutez la ligne clé, écrite exactement : « ${line} ».`,
    nameWrong: name => `Le nom n’est pas écrit comme décidé (« ${name} »).`, nameFix: name => `Écrivez le nom exactement « ${name} ».`,
    colours: 'Une couleur hors palette, ou qu’on ne peut pas vérifier.', coloursFix: list => `N’utilisez que les couleurs de la palette, en hexadécimal : ${list}.`,
    fonts: 'Une police hors des polices de la marque est en tête d’une font-family.', fontsFix: list => `Commencez chaque font-family par une police de la marque : ${list}.`,
    sentences: (n, max) => `${n} phrase${n === 1 ? ' dépasse' : 's dépassent'} ${max} mots.`, sentencesFix: max => `Réduisez chacune à ${max} mots ou moins.`,
    exclamation: n => `La pièce compte ${n} point${n === 1 ? '' : 's'} d’exclamation.`, exclamationFix: 'Terminez la phrase par un point.',
    logo: 'Le fichier du logo échoue aux contrôles du logo.', logoFix: 'Corrigez chaque point nommé et vérifiez à nouveau le fichier.',
    reasons: { noModel: 'aucun modèle n’a lu la pièce', notRendered: 'la pièce n’a pas été rendue : parts, contraste et placement ne sont pas mesurés', noText: 'la pièce ne contient pas de texte', noColours: 'la pièce ne nomme aucune couleur', fontsHtmlOnly: 'les polices ne sont lues que dans un fichier HTML', logoFile: 'le logo n’est jugé que si le fichier est marqué comme logo', nameAbsent: 'le nom n’apparaît pas dans la pièce', unreadable: 'la réponse du modèle n’était pas lisible', noEvidence: 'le modèle n’a cité rien qui soit dans la pièce : son constat n’est pas retenu', judgedOnText: 'seul le texte de la pièce a été lu', truncated: 'le modèle n’a lu que le début de la pièce' }
  }
}

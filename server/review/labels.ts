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
  pageColours: (n: number) => string
  pageColoursFix: string
  swatch: (hex: string, uses: number, nearest: string) => string
  pageLanguage: (page: string, book: string) => string
  pageSheets: (read: number, found: number) => string
  pageNoSheets: string
  pagePartly: string
  logo: string
  logoFix: string
  reasons: Record<'noModel' | 'notRendered' | 'noText' | 'noColours' | 'fontsHtmlOnly' | 'logoFile' | 'nameAbsent' | 'unreadable' | 'noEvidence' | 'judgedOnText' | 'truncated' | 'notHome' | 'otherLanguage' | 'sheetsMissing' | 'coloursUnread' | 'noFonts' | 'pageLogo', string>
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
    pageColours: n => `${n} colour${n === 1 ? '' : 's'} on the page ${n === 1 ? 'is' : 'are'} outside the palette.`, pageColoursFix: 'Replace each with the palette colour beside it, or take it into the brand book.',
    swatch: (hex, uses, nearest) => `${hex} (${uses}×), nearest: ${nearest}`,
    pageLanguage: (page, book) => `The page says it is in ${page}; the brand book is in ${book}. The literal core line is not tested.`,
    pageSheets: (read, found) => `${read} of ${found} style sheets were read. Colours and fonts come from the rules that fit this page, which is close, not exact.`,
    pageNoSheets: 'The page links no style sheets. Colours and fonts come from the page itself.', pagePartly: 'The page or a style sheet is larger than 1 MB. Only the first part was read.',
    logo: 'The logo file breaks the logo checks.', logoFix: 'Fix each point named and check the file again.',
    reasons: { noModel: 'no model was used to read the piece', notRendered: 'the piece was not rendered, so shares, contrast and placement are not measured', noText: 'the piece holds no text', noColours: 'the piece names no colours', fontsHtmlOnly: 'fonts are read only in an HTML file', logoFile: 'the logo is judged only when the file is marked as the logo', nameAbsent: 'the name does not appear in the piece', unreadable: 'the answer of the model could not be read', noEvidence: 'the model quoted nothing that is in the piece, so its finding is not kept', judgedOnText: 'only the text of the piece was read', truncated: 'the model read only the first part of the piece', notHome: 'the core line is expected on the home page only', otherLanguage: 'the page is in another language than the brand book', sheetsMissing: 'not every style sheet could be read', coloursUnread: 'some colours are written in a way that is not read', noFonts: 'the page names no fonts', pageLogo: 'the logo on a web page is not judged' }
  },
  nl: {
    heading: 'Merkreview', piece: 'Stuk', book: 'Merkboek', draftDecision: 'conceptbeslissing', noModel: 'Er is geen model gebruikt: de beslissingen die gelezen moeten worden zijn niet getest.',
    severity: { blocker: 'blokkerend', major: 'zwaar', minor: 'licht', polish: 'verfijning' },
    verdict: { 'pass': 'geslaagd', 'fail': 'gefaald', 'not-testable': 'niet testbaar' },
    evidence: 'Bewijs', fix: 'Oplossing', coverage: 'Dekking', beyond: 'Meer dan oplossen', findings: 'Bevindingen', none: 'In wat getest kon worden is geen beslissing geschonden.',
    summary: (counts, tested, total) => `${counts}. ${tested} van ${total} beslissingen zijn getest.`,
    sectionLine: (s, f, p, n) => `${s}: ${f} bevinding${f === 1 ? '' : 'en'}, ${p} geslaagd, ${n} niet testbaar`,
    coreMissing: 'De kernzin ontbreekt, of staat er niet precies zoals besloten.', coreFix: line => `Zet de kernzin erin, precies zo gespeld: “${line}”.`,
    nameWrong: name => `De naam is niet gespeld zoals besloten (“${name}”).`, nameFix: name => `Schrijf de naam precies als “${name}”.`,
    colours: 'Een kleur buiten het palet, of een kleur die niet te controleren is.', coloursFix: list => `Gebruik alleen de kleuren van het palet, als hex: ${list}.`,
    fonts: 'Een lettertype buiten de merkfonts staat vooraan in een font-family.', fontsFix: list => `Begin elke font-family met een merkfont: ${list}.`,
    sentences: (n, max) => `${n} ${n === 1 ? 'zin is' : 'zinnen zijn'} langer dan ${max} woorden.`, sentencesFix: max => `Kort elke zin in tot ${max} woorden of minder.`,
    exclamation: n => `Het stuk heeft ${n} uitroepteken${n === 1 ? '' : 's'}.`, exclamationFix: 'Eindig de zin met een punt.',
    pageColours: n => `${n} ${n === 1 ? 'kleur' : 'kleuren'} op de pagina ${n === 1 ? 'valt' : 'vallen'} buiten het palet.`, pageColoursFix: 'Vervang elke kleur door de paletkleur ernaast, of neem ze op in het merkboek.',
    swatch: (hex, uses, nearest) => `${hex} (${uses}×), dichtstbij: ${nearest}`,
    pageLanguage: (page, book) => `De pagina zegt dat ze in het ${page} is; het merkboek is in het ${book}. De letterlijke kernzin is niet getest.`,
    pageSheets: (read, found) => `${read} van ${found} stylesheets zijn gelezen. Kleuren en lettertypes komen uit de regels die bij deze pagina passen. Dat is een benadering.`,
    pageNoSheets: 'De pagina verwijst naar geen stylesheets. Kleuren en lettertypes komen uit de pagina zelf.', pagePartly: 'De pagina of een stylesheet is groter dan 1 MB. Alleen het eerste deel is gelezen.',
    logo: 'Het logobestand haalt de logochecks niet.', logoFix: 'Los elk genoemd punt op en controleer het bestand opnieuw.',
    reasons: { noModel: 'er is geen model gebruikt om het stuk te lezen', notRendered: 'het stuk is niet weergegeven, dus aandelen, contrast en plaatsing zijn niet gemeten', noText: 'het stuk bevat geen tekst', noColours: 'het stuk noemt geen kleuren', fontsHtmlOnly: 'lettertypes worden alleen in een HTML-bestand gelezen', logoFile: 'het logo wordt alleen beoordeeld als het bestand als logo is aangeduid', nameAbsent: 'de naam komt in het stuk niet voor', unreadable: 'het antwoord van het model was niet te lezen', noEvidence: 'het model citeerde niets dat in het stuk staat, dus de bevinding is niet bewaard', judgedOnText: 'alleen de tekst van het stuk is gelezen', truncated: 'het model las alleen het eerste deel van het stuk', notHome: 'de kernzin wordt alleen op de startpagina verwacht', otherLanguage: 'de pagina is in een andere taal dan het merkboek', sheetsMissing: 'niet elke stylesheet kon gelezen worden', coloursUnread: 'sommige kleuren zijn geschreven op een manier die niet gelezen wordt', noFonts: 'de pagina noemt geen lettertypes', pageLogo: 'het logo op een webpagina wordt niet beoordeeld' }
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
    pageColours: n => `${n} couleur${n === 1 ? '' : 's'} de la page ${n === 1 ? 'est' : 'sont'} hors palette.`, pageColoursFix: 'Remplacez chacune par la couleur de la palette à côté, ou ajoutez-la à la charte.',
    swatch: (hex, uses, nearest) => `${hex} (${uses}×), la plus proche : ${nearest}`,
    pageLanguage: (page, book) => `La page indique la langue ${page} ; la charte est en ${book}. La ligne clé littérale n’est pas testée.`,
    pageSheets: (read, found) => `Feuilles de style lues : ${read} sur ${found}. Les couleurs et les polices viennent des règles qui correspondent à cette page. C’est une approximation.`,
    pageNoSheets: 'La page ne renvoie à aucune feuille de style. Les couleurs et les polices viennent de la page elle-même.', pagePartly: 'La page ou une feuille de style dépasse 1 Mo. Seul le début a été lu.',
    logo: 'Le fichier du logo échoue aux contrôles du logo.', logoFix: 'Corrigez chaque point nommé et vérifiez à nouveau le fichier.',
    reasons: { noModel: 'aucun modèle n’a lu la pièce', notRendered: 'la pièce n’a pas été rendue : parts, contraste et placement ne sont pas mesurés', noText: 'la pièce ne contient pas de texte', noColours: 'la pièce ne nomme aucune couleur', fontsHtmlOnly: 'les polices ne sont lues que dans un fichier HTML', logoFile: 'le logo n’est jugé que si le fichier est marqué comme logo', nameAbsent: 'le nom n’apparaît pas dans la pièce', unreadable: 'la réponse du modèle n’était pas lisible', noEvidence: 'le modèle n’a cité rien qui soit dans la pièce : son constat n’est pas retenu', judgedOnText: 'seul le texte de la pièce a été lu', truncated: 'le modèle n’a lu que le début de la pièce', notHome: 'la ligne clé n’est attendue que sur la page d’accueil', otherLanguage: 'la page est dans une autre langue que la charte', sheetsMissing: 'certaines feuilles de style n’ont pas pu être lues', coloursUnread: 'certaines couleurs sont écrites d’une façon qui n’est pas lue', noFonts: 'la page ne nomme aucune police', pageLogo: 'le logo d’une page web n’est pas jugé' }
  }
}

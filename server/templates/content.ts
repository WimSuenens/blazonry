import type { Lang } from '../presentation/labels'
import type { Role, TypeId } from './layouts'

// The words the templates and their mockups carry, in the language of the brand book. Nothing here is a claim about the
// company: example text is marked as example, and the headline is the owner's own Core message.
interface Words {
  example: string
  body: string
  cta: string
  contact: string
  facts: [string, string, string]
  attribution: string
  name: string
  job: string
  photo: string
  recipient: string[]
  date: string
  subject: string
  salutation: string
  closing: string
  company: string
  number: string
  quote: string
  details: string[]
  report: string
  subtitle: string
  chapter: string
  paragraph: string
  points: [string, string, string]
  callout: string
  caption: string
  prices: string[][]
  totals: [string, string][]
  figures: string[][]
  terms: string
  agreed: string
  roles: Record<Role, string>
  sections: Record<string, string>
  types: Record<TypeId, string>
  layouts: Record<string, string>
}

export const WORDS: Record<Lang, Words> = {
  en: {
    example: 'example',
    body: 'Example text in the voice of the brand. Replace it with your own.',
    cta: 'Book an appointment',
    contact: 'name@example.org · +00 000 00 00 00',
    facts: ['Example fact one', 'Example fact two', 'Example fact three'],
    attribution: 'Name, role',
    name: 'First Last',
    job: 'Role',
    photo: 'Photo',
    recipient: ['Name of the recipient', 'Street and number', 'Postcode and town'],
    date: 'Town, date',
    subject: 'Subject of the letter',
    salutation: 'Dear Sir or Madam,',
    closing: 'Kind regards,',
    company: 'Street and number, postcode and town · company number · account number',
    number: 'Page',
    quote: 'Quote',
    details: ['Quote number: 000', 'Date: date', 'Valid until: date'],
    report: 'Title of the report',
    subtitle: 'Subtitle · date',
    chapter: 'Title of a chapter',
    paragraph: 'Title of a part',
    points: ['First point', 'Second point', 'Third point'],
    callout: 'A sentence that deserves attention.',
    caption: 'Table 1. What the table shows.',
    prices: [['Description', 'Number', 'Price', 'Total'], ['First item', '1', '0.00', '0.00'], ['Second item', '1', '0.00', '0.00'], ['Third item', '1', '0.00', '0.00']],
    totals: [['Subtotal', '0.00'], ['VAT', '0.00'], ['Total', '0.00']],
    figures: [['Subject', 'Before', 'After'], ['First row', '0', '0'], ['Second row', '0', '0'], ['Third row', '0', '0']],
    terms: 'Example text for the terms: when you start, how long it takes, and when the customer pays.',
    agreed: 'For approval: name, date and signature',
    roles: { logo: 'Logo', headline: 'Headline', kicker: 'Name', body: 'Text', fact: 'Fact', cta: 'Call to action', contact: 'Contact', image: 'Photo', field: 'Colour field', rule: 'Line', quote: 'Quote', attribution: 'Who said it', name: 'Name', job: 'Role', recipient: 'Recipient', letter: 'Letter', company: 'Company details', number: 'Page number', heading: 'Title', subtitle: 'Subtitle', details: 'Number and date', table: 'Table', terms: 'Terms and signature', section: 'Chapter with text and list' },
    sections: { post: 'Post', page: 'Page', signature: 'Signature', title: 'Title slide', statement: 'Statement slide', content: 'Content slide', next: 'Next page', cover: 'Cover' },
    types: { 'social-square': 'Social post, square', 'onepager': 'One-pager', 'letter': 'Letterhead', 'quote': 'Quote', 'report': 'Report', 'email-signature': 'Email signature', 'slide': 'Slides' },
    layouts: { 'social-square-A': 'Core line', 'social-square-B': 'Announcement', 'social-square-C': 'Quote', 'onepager-A': 'Offer', 'onepager-B': 'Story', 'letter-A': 'Logo on the left', 'letter-B': 'Logo in the centre', 'quote-A': 'Logo on the left', 'quote-B': 'Logo in the centre', 'report-A': 'Cover with a colour field', 'report-B': 'Plain cover', 'email-signature-A': 'Stacked', 'email-signature-B': 'Side by side', 'slide-A': 'Bar at the side', 'slide-B': 'Centred' }
  },
  nl: {
    example: 'voorbeeld',
    body: 'Voorbeeldtekst in de stem van het merk. Vervang ze door je eigen tekst.',
    cta: 'Maak een afspraak',
    contact: 'naam@example.org · +00 000 00 00 00',
    facts: ['Voorbeeldfeit een', 'Voorbeeldfeit twee', 'Voorbeeldfeit drie'],
    attribution: 'Naam, functie',
    name: 'Voornaam Achternaam',
    job: 'Functie',
    photo: 'Foto',
    recipient: ['Naam van de ontvanger', 'Straat en nummer', 'Postcode en plaats'],
    date: 'Plaats, datum',
    subject: 'Onderwerp van de brief',
    salutation: 'Geachte heer of mevrouw,',
    closing: 'Met vriendelijke groeten,',
    company: 'Straat en nummer, postcode en plaats · ondernemingsnummer · rekeningnummer',
    number: 'Pagina',
    quote: 'Offerte',
    details: ['Offertenummer: 000', 'Datum: datum', 'Geldig tot: datum'],
    report: 'Titel van het verslag',
    subtitle: 'Ondertitel · datum',
    chapter: 'Titel van een hoofdstuk',
    paragraph: 'Titel van een onderdeel',
    points: ['Eerste punt', 'Tweede punt', 'Derde punt'],
    callout: 'Een zin die aandacht verdient.',
    caption: 'Tabel 1. Wat de tabel toont.',
    prices: [['Omschrijving', 'Aantal', 'Prijs', 'Totaal'], ['Eerste onderdeel', '1', '0,00', '0,00'], ['Tweede onderdeel', '1', '0,00', '0,00'], ['Derde onderdeel', '1', '0,00', '0,00']],
    totals: [['Subtotaal', '0,00'], ['Btw', '0,00'], ['Totaal', '0,00']],
    figures: [['Onderwerp', 'Voor', 'Na'], ['Eerste rij', '0', '0'], ['Tweede rij', '0', '0'], ['Derde rij', '0', '0']],
    terms: 'Voorbeeldtekst voor de voorwaarden: wanneer je start, hoelang het duurt en wanneer de klant betaalt.',
    agreed: 'Voor akkoord: naam, datum en handtekening',
    roles: { logo: 'Logo', headline: 'Kop', kicker: 'Naam', body: 'Tekst', fact: 'Feit', cta: 'Oproep tot actie', contact: 'Contact', image: 'Foto', field: 'Kleurvlak', rule: 'Lijn', quote: 'Citaat', attribution: 'Wie het zei', name: 'Naam', job: 'Functie', recipient: 'Ontvanger', letter: 'Brief', company: 'Bedrijfsgegevens', number: 'Paginanummer', heading: 'Titel', subtitle: 'Ondertitel', details: 'Nummer en datum', table: 'Tabel', terms: 'Voorwaarden en handtekening', section: 'Hoofdstuk met tekst en lijst' },
    sections: { post: 'Post', page: 'Pagina', signature: 'Handtekening', title: 'Titeldia', statement: 'Stellingdia', content: 'Inhoudsdia', next: 'Vervolgpagina', cover: 'Omslag' },
    types: { 'social-square': 'Social post, vierkant', 'onepager': 'Eenpagina', 'letter': 'Briefpapier', 'quote': 'Offerte', 'report': 'Verslag', 'email-signature': 'E-mailhandtekening', 'slide': 'Dia’s' },
    layouts: { 'social-square-A': 'Kernzin', 'social-square-B': 'Aankondiging', 'social-square-C': 'Citaat', 'onepager-A': 'Aanbod', 'onepager-B': 'Verhaal', 'letter-A': 'Logo links', 'letter-B': 'Logo in het midden', 'quote-A': 'Logo links', 'quote-B': 'Logo in het midden', 'report-A': 'Omslag met kleurvlak', 'report-B': 'Sobere omslag', 'email-signature-A': 'Gestapeld', 'email-signature-B': 'Naast elkaar', 'slide-A': 'Balk aan de zijkant', 'slide-B': 'Gecentreerd' }
  },
  fr: {
    example: 'exemple',
    body: 'Texte d’exemple dans la voix de la marque. Remplacez-le par le vôtre.',
    cta: 'Prenez rendez-vous',
    contact: 'nom@example.org · +00 000 00 00 00',
    facts: ['Fait d’exemple un', 'Fait d’exemple deux', 'Fait d’exemple trois'],
    attribution: 'Nom, fonction',
    name: 'Prénom Nom',
    job: 'Fonction',
    photo: 'Photo',
    recipient: ['Nom du destinataire', 'Rue et numéro', 'Code postal et ville'],
    date: 'Ville, date',
    subject: 'Objet de la lettre',
    salutation: 'Madame, Monsieur,',
    closing: 'Cordialement,',
    company: 'Rue et numéro, code postal et ville · numéro d’entreprise · numéro de compte',
    number: 'Page',
    quote: 'Devis',
    details: ['Numéro du devis\u00A0: 000', 'Date\u00A0: date', 'Valable jusqu’au\u00A0: date'],
    report: 'Titre du rapport',
    subtitle: 'Sous-titre · date',
    chapter: 'Titre d’un chapitre',
    paragraph: 'Titre d’une partie',
    points: ['Premier point', 'Deuxième point', 'Troisième point'],
    callout: 'Une phrase qui mérite l’attention.',
    caption: 'Tableau 1. Ce que montre le tableau.',
    prices: [['Description', 'Nombre', 'Prix', 'Total'], ['Premier élément', '1', '0,00', '0,00'], ['Deuxième élément', '1', '0,00', '0,00'], ['Troisième élément', '1', '0,00', '0,00']],
    totals: [['Sous-total', '0,00'], ['TVA', '0,00'], ['Total', '0,00']],
    figures: [['Sujet', 'Avant', 'Après'], ['Première ligne', '0', '0'], ['Deuxième ligne', '0', '0'], ['Troisième ligne', '0', '0']],
    terms: 'Texte d’exemple pour les conditions\u00A0: quand vous commencez, combien de temps cela prend et quand le client paie.',
    agreed: 'Pour accord\u00A0: nom, date et signature',
    roles: { logo: 'Logo', headline: 'Titre', kicker: 'Nom', body: 'Texte', fact: 'Fait', cta: 'Appel à l’action', contact: 'Contact', image: 'Photo', field: 'Aplat de couleur', rule: 'Ligne', quote: 'Citation', attribution: 'Qui l’a dit', name: 'Nom', job: 'Fonction', recipient: 'Destinataire', letter: 'Lettre', company: 'Coordonnées de l’entreprise', number: 'Numéro de page', heading: 'Titre', subtitle: 'Sous-titre', details: 'Numéro et date', table: 'Tableau', terms: 'Conditions et signature', section: 'Chapitre avec texte et liste' },
    sections: { post: 'Publication', page: 'Page', signature: 'Signature', title: 'Diapo de titre', statement: 'Diapo d’affirmation', content: 'Diapo de contenu', next: 'Page suivante', cover: 'Couverture' },
    types: { 'social-square': 'Publication sociale, carrée', 'onepager': 'Page unique', 'letter': 'Papier à lettres', 'quote': 'Devis', 'report': 'Rapport', 'email-signature': 'Signature d’e-mail', 'slide': 'Diapositives' },
    layouts: { 'social-square-A': 'Ligne clé', 'social-square-B': 'Annonce', 'social-square-C': 'Citation', 'onepager-A': 'Offre', 'onepager-B': 'Histoire', 'letter-A': 'Logo à gauche', 'letter-B': 'Logo au centre', 'quote-A': 'Logo à gauche', 'quote-B': 'Logo au centre', 'report-A': 'Couverture avec aplat', 'report-B': 'Couverture sobre', 'email-signature-A': 'Empilée', 'email-signature-B': 'Côte à côte', 'slide-A': 'Barre sur le côté', 'slide-B': 'Centrée' }
  }
}

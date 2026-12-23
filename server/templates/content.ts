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
    roles: { logo: 'Logo', headline: 'Headline', kicker: 'Name', body: 'Text', fact: 'Fact', cta: 'Call to action', contact: 'Contact', image: 'Photo', field: 'Colour field', rule: 'Line', quote: 'Quote', attribution: 'Who said it', name: 'Name', job: 'Role' },
    sections: { post: 'Post', page: 'Page', signature: 'Signature', title: 'Title slide', statement: 'Statement slide', content: 'Content slide' },
    types: { 'social-square': 'Social post, square', 'onepager': 'One-pager', 'email-signature': 'Email signature', 'slide': 'Slides' },
    layouts: { 'social-square-A': 'Core line', 'social-square-B': 'Announcement', 'social-square-C': 'Quote', 'onepager-A': 'Offer', 'onepager-B': 'Story', 'email-signature-A': 'Stacked', 'email-signature-B': 'Side by side', 'slide-A': 'Bar at the side', 'slide-B': 'Centred' }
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
    roles: { logo: 'Logo', headline: 'Kop', kicker: 'Naam', body: 'Tekst', fact: 'Feit', cta: 'Oproep tot actie', contact: 'Contact', image: 'Foto', field: 'Kleurvlak', rule: 'Lijn', quote: 'Citaat', attribution: 'Wie het zei', name: 'Naam', job: 'Functie' },
    sections: { post: 'Post', page: 'Pagina', signature: 'Handtekening', title: 'Titeldia', statement: 'Stellingdia', content: 'Inhoudsdia' },
    types: { 'social-square': 'Social post, vierkant', 'onepager': 'Eenpagina', 'email-signature': 'E-mailhandtekening', 'slide': 'Dia’s' },
    layouts: { 'social-square-A': 'Kernzin', 'social-square-B': 'Aankondiging', 'social-square-C': 'Citaat', 'onepager-A': 'Aanbod', 'onepager-B': 'Verhaal', 'email-signature-A': 'Gestapeld', 'email-signature-B': 'Naast elkaar', 'slide-A': 'Balk aan de zijkant', 'slide-B': 'Gecentreerd' }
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
    roles: { logo: 'Logo', headline: 'Titre', kicker: 'Nom', body: 'Texte', fact: 'Fait', cta: 'Appel à l’action', contact: 'Contact', image: 'Photo', field: 'Aplat de couleur', rule: 'Ligne', quote: 'Citation', attribution: 'Qui l’a dit', name: 'Nom', job: 'Fonction' },
    sections: { post: 'Publication', page: 'Page', signature: 'Signature', title: 'Diapo de titre', statement: 'Diapo d’affirmation', content: 'Diapo de contenu' },
    types: { 'social-square': 'Publication sociale, carrée', 'onepager': 'Page unique', 'email-signature': 'Signature d’e-mail', 'slide': 'Diapositives' },
    layouts: { 'social-square-A': 'Ligne clé', 'social-square-B': 'Annonce', 'social-square-C': 'Citation', 'onepager-A': 'Offre', 'onepager-B': 'Histoire', 'email-signature-A': 'Empilée', 'email-signature-B': 'Côte à côte', 'slide-A': 'Barre sur le côté', 'slide-B': 'Centrée' }
  }
}

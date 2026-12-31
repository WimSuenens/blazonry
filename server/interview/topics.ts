// The topics of the interview: the eleven sections of the brand book, in the order they are decided, and what each one
// has to yield. How many questions that takes depends on the answers. A `must` is a named gap until a decision settles
// it. An `extra` is asked only when the owner's own answers give a reason to; it never holds a topic open.
// Each need carries source material for the interviewer, in English: it says it in the language of the brand book.
// `example` is a counted line (a number, a name, an allowed set, a rule with its exception) for an imaginary bicycle
// repair shop. Only the scripted model uses it: a real model never sees it, or its facts end up in someone else's book.
import type { SECTIONS } from './brand'

export type SectionName = typeof SECTIONS[number]
export type Writes = 'name' | 'colours' | 'fonts'

export interface Need {
  id: string
  section: SectionName
  must: boolean
  title: string
  ask: string
  why: string // "Why do we ask this?"
  example: string
  writes?: Writes // the answer also fills this part of the front matter
  // How it is asked. `own`: the owner answers first, with hints and without a recommendation. `alone`: a choice you have
  // to see, so it is the only card of its round. `detail`: an agreement for production, not asked but derived and shown
  // for approval. `customers`: a statement about customers, an assumption until somebody asked them.
  trait?: 'own' | 'alone' | 'detail' | 'customers'
}

// What a topic waits for: the topics that must be settled first, because their decisions are what its recommendations
// are built from.
export const TOPICS: { section: SectionName, waitsFor: SectionName[] }[] = [
  { section: 'Audience', waitsFor: [] },
  { section: 'Purpose', waitsFor: [] },
  { section: 'Positioning', waitsFor: ['Audience', 'Purpose'] },
  { section: 'Personality and tone', waitsFor: ['Audience', 'Purpose'] },
  { section: 'Core message', waitsFor: ['Positioning', 'Personality and tone'] },
  { section: 'Naming', waitsFor: ['Audience', 'Personality and tone', 'Core message'] },
  { section: 'Colour', waitsFor: ['Audience', 'Personality and tone', 'Core message'] },
  { section: 'Type', waitsFor: ['Audience', 'Personality and tone', 'Core message'] },
  { section: 'Logo', waitsFor: ['Naming', 'Colour'] },
  { section: 'Imagery', waitsFor: ['Colour'] },
  { section: 'Rules', waitsFor: ['Positioning', 'Personality and tone', 'Core message'] }
]

const need = (must: boolean) => (section: SectionName, id: string, title: string, ask: string, why: string, example: string, writes?: Writes): Need => ({ id: `${section.toLowerCase().split(' ')[0]}.${id}`, section, must, title, ask, why, example, ...(writes ? { writes } : {}) })
const must = need(true)
const extra = need(false)

const TRAITS: Record<string, Need['trait']> = {
  'audience.who': 'customers', 'audience.moment': 'customers', 'audience.meet': 'customers', 'positioning.alternatives': 'customers',
  'purpose.problem': 'own', 'purpose.values': 'own', 'personality.traits': 'own',
  'colour.palette': 'alone', 'type.families': 'alone', 'logo.sign': 'alone',
  'colour.shares': 'detail', 'type.licence': 'detail', 'imagery.shows': 'detail', 'rules.never': 'detail'
}

export const NEEDS: Need[] = [
  must('Audience', 'who', 'Who buys?', 'Who buys: one sentence with an age range, a place and a behaviour.',
    'Whoever writes or designs for the brand needs a real person in mind. An age, a place and a behaviour make two people picture the same customer.',
    'City cyclists in Ghent aged 25 to 55 who ride daily.'),
  must('Audience', 'moment', 'What had just happened?', 'What had just happened when a customer went looking for you? Choose the situation that comes up most.',
    'People think of a company in a situation, not in a category. The situation decides what they have to read first.',
    'The chain broke on the way to work, and the bike is needed again tomorrow.'),
  must('Audience', 'meet', 'Where do they first meet you?', 'Where does the audience meet the company first?',
    'The first meeting decides which files the brand needs first: a shop window, a search result, a delivery van.',
    'At the shop window, and in a local search result.'),
  extra('Audience', 'decide', 'How do they decide?', 'What does that person decide, how fast, and with how much money?',
    'How fast and how much decide the length and tone of every page: a quick, small purchase needs a short page.',
    'They decide within one visit and pay up to 150 euro without asking for a quote.'),
  extra('Audience', 'not', 'Who is it not for?', 'Who is the brand explicitly not for?',
    'Saying who is not welcome sharpens the message for everyone else, and stops the brand drifting toward whoever asks loudest.',
    'Not for racers who buy parts by weight.'),

  must('Purpose', 'problem', 'Why does this work matter?', 'What do customers lose when you close tomorrow? A plain answer is enough.',
    'The purpose is what every later decision is checked against. That is why it has to come from the owner, in the words the owner would use.',
    'It repairs bicycles that can still be saved instead of replacing them.'),
  must('Purpose', 'values', 'What do you always do, also when it costs money?', 'Name up to three things, the most important one first. Say what you do, not what you believe.',
    'Values on paper say little. Values a company acts on are noticed by customers and colleagues, and they settle a choice when two decisions clash.',
    'In this order: we repair before we replace; the price is fixed before we start; nobody works on Sunday.'),
  extra('Purpose', 'refuse', 'What will the company refuse?', 'What will the company refuse to do, even when asked?',
    'A refusal is the quickest test of a purpose: a company that refuses nothing has a purpose that costs nothing.',
    'It does not sell new bikes under 300 euro and does not fit parts it cannot warrant.'),
  extra('Purpose', 'number', 'Which number shows it works?', 'After 12 months, what one number shows the brand works?',
    'A mood cannot be wrong, a number can. One number lets the owners tell, a year on, whether the brand did its job.',
    '60% of customers return for a second repair within 12 months.'),

  must('Positioning', 'alternatives', 'What are the alternatives?', 'Which alternatives does the audience have today? Name two or three kinds; name a company only when you want to.',
    'A brand is chosen against something. Naming the alternatives shows what the audience compares you with.',
    'A chain store that replaces rather than repairs, a cheap online bike, and doing it themselves.'),
  must('Positioning', 'proofs', 'Why you, and what can they check?', 'Why would a customer in that situation choose you, and what can they check: a number, a document, a guarantee?',
    'Being relevant and showing proof come before being different. A customer can verify a proof, an adjective only asks to be trusted.',
    'A fixed price list on the wall, every repair done within 2 working days, 12 months of warranty on the work.'),
  extra('Positioning', 'difference', 'What is different, and why believe it?', 'What does this company do that those alternatives do not, and why would the audience believe it?',
    'A difference nobody can believe is a slogan. The reason to believe turns it into a claim you may print.',
    'It repairs what the others replace, and shows the repair price on the wall before any work starts.'),
  extra('Positioning', 'statement', 'Is this the statement?', 'Here is a draft: "For <audience> who <need>, <name> is the <category> that <benefit>, because <proof>." What is wrong with it?',
    'One sentence holds audience, need, category, benefit and proof. If it cannot be written, the earlier answers do not fit together yet.',
    'For city cyclists who want their bike back fast, Spokes is the repair shop that fixes before it replaces, because every price is on the wall and every repair takes two working days or less.'),

  must('Personality and tone', 'traits', 'Which three traits, and which two not?', 'Three personality traits in order of weight, and two the brand is not. Choose from pairs: honest or bold, calm or energetic, expert or friendly.',
    'Traits you can choose between are traits you can write to. Naming what the brand is not keeps each trait from becoming a mood word.',
    'Honest, handy, calm; not tough, not trendy.'),
  must('Personality and tone', 'sentences', 'How are sentences written?', 'Sentence rules: a maximum length, the person (you or we), the verb on buttons, exclamation marks.',
    'Length, person and button verbs are the parts of tone that two writers follow the same way and a reviewer can count.',
    'Sentences under 18 words, "you" and never "the customer", a verb on every button, no exclamation marks except in a thank-you.'),
  must('Personality and tone', 'trouble', 'What do you write when it goes wrong?', 'A customer has a fair complaint. Which two sentences do you send?',
    'Tone may differ per situation. A bad day shows whether the tone holds, so it is decided before that day comes.',
    'After a complaint, first what went wrong and then when it is fixed: "That should not have happened. It is ready tomorrow at ten."'),
  extra('Personality and tone', 'words', 'Which words always, which never?', 'Up to five words the brand always uses and five it never uses.',
    'A short word list is the cheapest check on voice there is: a reviewer can search for it.',
    'Always: repair, price, done, warranty, today. Never: premium, solution, synergy, best-in-class, unique.'),
  extra('Personality and tone', 'formality', 'How formal?', 'Formality in the language of the brand: tu or vous, du or Sie, je or u.',
    'Formal or informal address changes every sentence in the language, so it is settled once.',
    'Informal address to customers, formal address only in warranty letters.'),

  must('Core message', 'line', 'Which core line?', 'Which core line of at most eight words carries the positioning? Here are three candidates that stress different things: pick one or merge them.',
    'One short line is what people remember. It has to come from the positioning, or it promises something the brand cannot show.',
    'Core line: "Repair first. Then replace."'),
  extra('Core message', 'support', 'One supporting line per proof', 'Which supporting line belongs to each proof in Positioning?',
    'Each proof needs a sentence that carries it, so the core line never stands alone.',
    'Prices on the wall: "See the price before we start." Two days: "Back on the road in two days." Warranty: "Twelve months on every repair."'),

  must('Naming', 'name', 'Which name?', 'Which name? Here are candidates built from the strategy, each with one line of why: pick, merge or reject.',
    'A candidate is tested on what can be tested here: said aloud, spelled once by a listener, short enough for a small logo. No trademark or domain search is done.',
    'The name is Spokes.', 'name'),
  extra('Naming', 'spelling', 'How is it spelled?', 'Which spelling rules: capitals, spaces, abbreviations, the form in running text?',
    'A name written three ways is three brands. Fixing the spelling makes it checkable.',
    'One capital letter, never SPOKES and never "Spokes Bikes".'),
  extra('Naming', 'never', 'Which forms are never used?', 'Which spellings or forms are never used?',
    'The forbidden forms are what a reviewer actually searches for.',
    'Never "Spokes Bike Shop" and never the abbreviation "SBS".'),
  extra('Naming', 'languages', 'Does it work in every language?', 'Which languages must the name work in, and does it carry an unwanted meaning in any of them?',
    'A name with an unfortunate meaning in a market language is found out late, and costs most then.',
    'Dutch, French and English; no unwanted meaning found. A trademark and domain search by a professional is still to do.'),

  must('Colour', 'sector', 'Fit in with the sector, or stand out?', 'Which colours do the alternatives use, and does the brand fit in with them or stand out?',
    'A colour has no fixed meaning. What counts is whether customers recognise it, whether it differs from the alternatives, and whether it can be read.',
    'Stand out: the chain stores are blue and yellow, so the main colour is copper.'),
  must('Colour', 'palette', 'Which palette?', 'Which palette? Here are two or three drawn from the traits, with hex values and the measured contrast of every pair: choose one.',
    'The contrast of every pair is measured before any decision is written, so no ratio appears for the first time after the rules are set.',
    'Background Paper #F5F2EA, text Ink #1A1B22, primary Copper #B5532B, secondary Pine #1F4D3A, highlight Yellow #F2C94C.', 'colours'),
  must('Colour', 'shares', 'Which colour fills how much, where?', 'Which colour may fill how much of a surface, and where may each appear?',
    'A share and a place are what a reviewer can look at on a finished page.',
    'Paper fills at least 60% of every surface; Copper appears only on links, the main button and the symbol, at most 10%.'),
  extra('Colour', 'notText', 'Which colour is never text?', 'Which colour is never a text colour, and what is its allowed use?',
    'A colour that fails as text gets an allowed use, such as a highlight behind a word, and a rule against text.',
    'Yellow is only a highlight behind a word, never a text colour.'),

  must('Type', 'families', 'Which two families?', 'Which two families: one for headings, one for body text? Here are two pairings: choose one.',
    'Two families are enough to look consistent, and few enough that each can be checked on a page.',
    'Headings in Fraunces, body text in Inter.'),
  must('Type', 'licence', 'Which licence and which sizes?', 'Do these settings hold: the licence and fallback of each family, the size and line height of body text, the longest line?',
    'These are agreements for production, not a matter of taste. A font may only be embedded when its licence allows it, and sizes are numbers a page can be checked against.',
    'Both are open licence, with serif and sans-serif as fallback; body text at 17 px with line height 1.6; at most 66 characters per line.', 'fonts'),
  extra('Type', 'never', 'Which weights, and what is never done?', 'Which weights, and what is never done: all capitals, letter-spacing, italics?',
    'What is never done is the part of type that is easiest to check.',
    'Headings 600, body 400; never all capitals and never letter-spacing.'),

  must('Logo', 'sign', 'Which sign do you repeat everywhere?', 'The name alone, a letter beside the name, or a symbol beside the name? Say also what must stay from the logo there is now.',
    'A small number of fixed signs, repeated everywhere, is what makes a company recognised. A sign customers already know is worth more than a new one.',
    'The name alone, set in the heading font, on every file; nothing of an earlier logo has to stay.'),

  must('Imagery', 'shows', 'What do images show, and in which form?', 'What do images show and never show, are they photos or illustrations, and in which ratio?',
    'A subject rule says what to look for in an image and what to throw away. One type and one ratio make pages look like they belong together.',
    'Photos show hands and tools at work, in daylight, with no posed faces; one per page, ratio 3:2.'),
  extra('Imagery', 'icons', 'Which icons?', 'Which icon set, size and stroke, when icons are used?',
    'Icons from different sets look like different brands. One set, size and stroke keeps them one.',
    'Outline icons on a 24 px grid with a 1.5 px stroke.'),

  must('Rules', 'never', 'What does the brand never do?', 'What does the brand never do, and who may allow an exception?',
    'These limits protect the brand when somebody in a hurry writes a page. Without a named person, every exception is a quiet new rule.',
    'No comparison with competitors by name, and no claim without a proof from Positioning. Exception: only the owner, in writing, for one piece of work at a time.'),
  extra('Rules', 'core', 'Where does the core line appear?', 'Where must the core line always appear, and where never?',
    'A rule about placement is one a reviewer can check on a finished page.',
    'The core line is at the top or bottom of every page and never over a photo. Exception: none.')
].map(item => ({ ...item, trait: TRAITS[item.id] }))

export const MUSTS = NEEDS.filter(item => item.must)
export const needById = (id: string) => NEEDS.find(item => item.id === id)

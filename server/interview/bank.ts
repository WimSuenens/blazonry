// The questions of the interview, in the order of the branding plugin's strategy and identity interviews. Each one
// ends in a counted decision: a number, a name, an allowed set, or a rule with its exception. `example` is such a
// line for an imaginary bicycle repair shop; the interviewer builds a better one from the owner's earlier answers.
// The text is English source material: the interviewer says it in the language of the brand book.
import type { SECTIONS } from './brand'

export type SectionName = typeof SECTIONS[number]
export type Writes = 'name' | 'colours' | 'fonts'

export interface Question {
  id: string
  section: SectionName
  title: string
  ask: string
  why: string // "Why do we ask this?"
  example: string
  writes?: Writes // the answer also fills this part of the front matter
}

// What a section waits for: the sections whose questions must be answered or skipped first, because their decisions
// are what its recommendations are built from. Logo is left out: the logo is made with the files.
export const SECTION_ORDER: { section: SectionName, waitsFor: SectionName[] }[] = [
  { section: 'Purpose', waitsFor: [] },
  { section: 'Audience', waitsFor: [] },
  { section: 'Positioning', waitsFor: ['Purpose', 'Audience'] },
  { section: 'Personality and tone', waitsFor: ['Audience'] },
  { section: 'Core message', waitsFor: ['Positioning', 'Personality and tone'] },
  { section: 'Rules', waitsFor: ['Personality and tone', 'Core message'] },
  { section: 'Naming', waitsFor: ['Audience', 'Personality and tone', 'Core message'] },
  { section: 'Colour', waitsFor: ['Audience', 'Personality and tone', 'Core message'] },
  { section: 'Type', waitsFor: ['Audience', 'Personality and tone', 'Core message'] },
  { section: 'Imagery', waitsFor: ['Colour'] }
]

const q = (section: SectionName, id: string, title: string, ask: string, why: string, example: string, writes?: Writes): Question => ({ id: `${section.toLowerCase().split(' ')[0]}.${id}`, section, title, ask, why, example, ...(writes ? { writes } : {}) })

export const QUESTIONS: Question[] = [
  q('Purpose', 'problem', 'Why does the company exist?', 'What problem does the company solve, for whom, and what changes for them afterwards?',
    'The purpose is what every later decision is checked against. It has to name a problem, a person and a change, or nothing can be tested against it.',
    'It repairs bicycles that can still be saved instead of replacing them.'),
  q('Purpose', 'refuse', 'What will the company refuse?', 'What will the company refuse to do, even when asked?',
    'A refusal is the quickest test of a purpose: a company that refuses nothing has a purpose that costs nothing.',
    'It does not sell new bikes under 300 euro and does not fit parts it cannot warrant.'),
  q('Purpose', 'number', 'Which number shows it works?', 'After 12 months, what one number shows the brand works?',
    'A mood cannot be wrong, a number can. One number lets the owners tell, a year on, whether the brand did its job.',
    '60% of customers return for a second repair within 12 months.'),

  q('Audience', 'who', 'Who buys?', 'Who buys: one sentence with an age range, a place and a behaviour.',
    'Whoever writes or designs for the brand needs a real person in mind. An age, a place and a behaviour make two people picture the same customer.',
    'City cyclists in Ghent aged 25 to 55 who ride daily.'),
  q('Audience', 'decide', 'How do they decide?', 'What does that person decide, how fast, and with how much money?',
    'How fast and how much decide the length and tone of every page: a quick, small purchase needs a short page.',
    'They decide within one visit and pay up to 150 euro without asking for a quote.'),
  q('Audience', 'not', 'Who is it not for?', 'Who is the brand explicitly not for?',
    'Saying who is not welcome sharpens the message for everyone else, and stops the brand drifting toward whoever asks loudest.',
    'Not for racers who buy parts by weight.'),
  q('Audience', 'meet', 'Where do they first meet you?', 'Where does the audience meet the company first?',
    'The first meeting decides which files the brand needs first: a shop window, a search result, a delivery van.',
    'At the shop window, and in a local search result.'),

  q('Positioning', 'alternatives', 'What are the alternatives?', 'Which alternatives does the audience have today? Name two or three kinds; name a company only when you want to.',
    'A brand is chosen against something. Naming the alternatives shows what the audience compares you with.',
    'A chain store that replaces rather than repairs, a cheap online bike, and doing it themselves.'),
  q('Positioning', 'difference', 'What is different, and why believe it?', 'What does this company do that those alternatives do not, and why would the audience believe it?',
    'A difference nobody can believe is a slogan. The reason to believe turns it into a claim you may print.',
    'It repairs what the others replace, and shows the repair price on the wall before any work starts.'),
  q('Positioning', 'proofs', 'Which three proofs can they check?', 'Which three proofs can the audience check: a number, a document, a guarantee?',
    'A customer can verify a proof, an adjective only asks to be trusted. The Rules later forbid any claim without one.',
    'A fixed price list on the wall, every repair done within 2 working days, 12 months of warranty on the work.'),
  q('Positioning', 'statement', 'Is this the statement?', 'Here is a draft: "For <audience> who <need>, <name> is the <category> that <benefit>, because <proof>." What is wrong with it?',
    'One sentence holds audience, need, category, benefit and proof. If it cannot be written, the earlier answers do not fit together yet.',
    'For city cyclists who want their bike back fast, Spokes is the repair shop that fixes before it replaces, because every price is on the wall and every repair takes two working days or less.'),

  q('Personality and tone', 'traits', 'Which three traits, and which two not?', 'Three personality traits in order of weight, and two the brand is not. Choose from pairs: honest or bold, calm or energetic, expert or friendly.',
    'Traits you can choose between are traits you can write to. Naming what the brand is not keeps each trait from becoming a mood word.',
    'Honest, handy, calm; not tough, not trendy.'),
  q('Personality and tone', 'sentences', 'How are sentences written?', 'Sentence rules: a maximum length, the person (you or we), the verb on buttons, exclamation marks.',
    'Length, person and button verbs are the parts of tone that two writers follow the same way and a reviewer can count.',
    'Sentences under 18 words, "you" and never "the customer", a verb on every button, no exclamation marks except in a thank-you.'),
  q('Personality and tone', 'words', 'Which words always, which never?', 'Up to five words the brand always uses and five it never uses.',
    'A short word list is the cheapest check on voice there is: a reviewer can search for it.',
    'Always: repair, price, done, warranty, today. Never: premium, solution, synergy, best-in-class, unique.'),
  q('Personality and tone', 'formality', 'How formal?', 'Formality in the language of the brand: tu or vous, du or Sie, je or u.',
    'Formal or informal address changes every sentence in the language, so it is settled once.',
    'Informal address to customers, formal address only in warranty letters.'),

  q('Core message', 'line', 'Which core line?', 'Which core line of at most eight words carries the positioning? Here are three candidates that stress different things: pick one or merge them.',
    'One short line is what people remember. It has to come from the positioning, or it promises something the brand cannot show.',
    'Core line: "Repair first. Then replace."'),
  q('Core message', 'support', 'One supporting line per proof', 'Which supporting line belongs to each proof in Positioning?',
    'Each proof needs a sentence that carries it, so the core line never stands alone.',
    'Prices on the wall: "See the price before we start." Two days: "Back on the road in two days." Warranty: "Twelve months on every repair."'),

  q('Rules', 'core', 'Where does the core line appear?', 'Where must the core line always appear, and where never?',
    'A rule about placement is one a reviewer can check on a finished page.',
    'The core line is at the top or bottom of every page and never over a photo. Exception: none.'),
  q('Rules', 'never', 'What does the brand never do?', 'What does the brand never do: name competitors, make a claim it cannot prove, join a topic?',
    'These limits protect the brand when somebody in a hurry writes a page. Each carries its exception, or the word none.',
    'No comparison with competitors by name, and no claim without a proof from Positioning. Exception: none.'),
  q('Rules', 'exception', 'Who approves an exception?', 'Who may approve an exception to a rule?',
    'Without a named person, every exception is a quiet new rule.',
    'The owner, in writing, for one piece of work at a time.'),

  q('Naming', 'name', 'Which name?', 'Which name? Here are candidates built from the strategy, each with one line of why: pick, merge or reject.',
    'A candidate is tested on what can be tested here: said aloud, spelled once by a listener, short enough for a small logo. No trademark or domain search is done.',
    'The name is Spokes.', 'name'),
  q('Naming', 'spelling', 'How is it spelled?', 'Which spelling rules: capitals, spaces, abbreviations, the form in running text?',
    'A name written three ways is three brands. Fixing the spelling makes it checkable.',
    'One capital letter, never SPOKES and never "Spokes Bikes".'),
  q('Naming', 'never', 'Which forms are never used?', 'Which spellings or forms are never used?',
    'The forbidden forms are what a reviewer actually searches for.',
    'Never "Spokes Bike Shop" and never the abbreviation "SBS".'),
  q('Naming', 'languages', 'Does it work in every language?', 'Which languages must the name work in, and does it carry an unwanted meaning in any of them?',
    'A name with an unfortunate meaning in a market language is found out late, and costs most then.',
    'Dutch, French and English; no unwanted meaning found. A trademark and domain search by a professional is still to do.'),

  q('Colour', 'roles', 'Which colours, in which roles?', 'How many colours: one background, one text colour, and which others? At most five roles: background, text, primary, secondary, highlight.',
    'Roles, not shades, are what a page is checked against: "primary on buttons" is a rule, "a nice blue" is not.',
    'Five roles: background, text, primary, secondary and highlight.'),
  q('Colour', 'palette', 'Which palette?', 'Which palette? Here are two or three drawn from the traits, with hex values and the measured contrast of every pair: choose one.',
    'The contrast of every pair is measured before any decision is written, so no ratio appears for the first time after the rules are set.',
    'Background Paper #F5F2EA, text Ink #1A1B22, primary Copper #B5532B, secondary Pine #1F4D3A, highlight Yellow #F2C94C.', 'colours'),
  q('Colour', 'shares', 'Which colour fills how much, where?', 'Which colour may fill how much of a surface, and where may each appear?',
    'A share and a place are what a reviewer can look at on a finished page.',
    'Paper fills at least 60% of every surface; Copper appears only on links, the main button and the symbol, at most 10%.'),
  q('Colour', 'notText', 'Which colour is never text?', 'Which colour is never a text colour, and what is its allowed use?',
    'A colour that fails as text gets an allowed use, such as a highlight behind a word, and a rule against text.',
    'Yellow is only a highlight behind a word, never a text colour.'),

  q('Type', 'families', 'Which two families?', 'Which two families: one for headings, one for body text? Here are two pairings: choose one.',
    'Two families are enough to look consistent, and few enough that each can be checked on a page.',
    'Headings in Fraunces, body text in Inter.'),
  q('Type', 'licence', 'Which licence and fallback?', 'Which licence does each carry, is there a file to embed, and which generic family (serif, sans-serif, monospace) stands in while it loads?',
    'A font may only be embedded when its licence allows it. The fallback is what shows while it loads, and is part of the font stack in code.',
    'Both are open licence; Fraunces falls back to serif and Inter to sans-serif.', 'fonts'),
  q('Type', 'sizes', 'Which sizes?', 'Which sizes: body size and line height, how many heading sizes, the longest line?',
    'Size, line height and line length are measured numbers, so a page can be checked against them.',
    'Body text at 17 px with line height 1.6; at most 66 characters per line; three sizes above body text.'),
  q('Type', 'never', 'Which weights, and what is never done?', 'Which weights, and what is never done: all capitals, letter-spacing, italics?',
    'What is never done is the part of type that is easiest to check.',
    'Headings 600, body 400; never all capitals and never letter-spacing.'),

  q('Imagery', 'type', 'Which kind of image?', 'Photography, illustration, or neither: which is the main image type?',
    'One main image type is what makes pages look like they belong together.',
    'Photography.'),
  q('Imagery', 'shows', 'What do images show, and never show?', 'What do images show, and what do they never show?',
    'A subject rule says what to look for in a photo and what to throw away.',
    'Photos show hands and tools at work, in daylight, with no posed faces.'),
  q('Imagery', 'format', 'Which format?', 'Which format: a ratio, how many per page, light, crop?',
    'Ratio and count are numbers a reviewer can read off a finished page.',
    'One photo per page, ratio 3:2.'),
  q('Imagery', 'icons', 'Which icons?', 'Which icon set, size and stroke, when icons are used?',
    'Icons from different sets look like different brands. One set, size and stroke keeps them one.',
    'Outline icons on a 24 px grid with a 1.5 px stroke.')
]

export const questionById = (id: string) => QUESTIONS.find(item => item.id === id)
export const questionsOf = (section: string) => QUESTIONS.filter(item => item.section === section)

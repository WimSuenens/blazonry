# Brand book

Every project holds a brand book: a structured document that exports as `brand.md` in format 1 of the branding plugin and imports back without loss. The page `/projects/<id>/brand` shows it by section.

## Sub-features

- `assumption` marks a statement about customers that nobody checked; the owner takes the mark away with `Mark as checked`.
- `book-facts` shows status, version and language (`Status draft, version 1, in English.`).
- `book-sections` lists each section with its decisions, its progress and who holds it.
- `book-export` downloads `brand.md` (`Export brand.md`).
- `book-import` replaces the book with a file the owner chooses (`Choose a brand.md file`, `Replace the decisions in this book`, `Import the file`).
- `book-language` (owner) gives the book another language: `Change the language` on the book page, and in the interview before the first question when the book and the screen differ (`language-differs`). Without decisions it changes at once. With decisions the model translates them (`Translate the decisions`), old and new stand side by side (`translated`) and every line can be rewritten; nothing is written before `Accept the translation`. A line that changed is a draft again; an approved book gets one new version with one line under Changes. A program checks that numbers, colour values and the names of the brand, its colours and its fonts are still there (`server/interview/translate.ts`); a line that fails twice is left empty for the owner. Without a model the script only marks each line with the language.
- `book-check` (owner, from two decisions) compares every decision with every other: `Check the whole book`, `check-working` while it runs, then the card of a contradiction (`contradiction`, `party`, `solution`) or `check-result`. At most six at a time; `check-result` says when there is more. Nothing is written before the last choice, and `Stop without changes` writes nothing. An approved decision that is reworded stays approved and gives a released book a new version. What the owner leaves with `Both hold, change nothing`, here or in the interview, is not asked again until one of the texts changes. `check-incomplete` says that not everything could be compared.
- `book-refuse` refuses a file that the plugin's checker would refuse, and names each problem with its line, beside the button. The book does not change.

## How to get to it (user POV)

- Owner: open a project, follow `Approve` in the route. Collaborators and an administrator with a grant can read the book; only the owner can import or hand sections over.

## Driving it with drive.mjs

Preconditions:

- A launched instance; the owner exists (`onboarding`).

- **Round trip.** `node .claude/skills/verify-blazonry/scripts/drive.mjs "$RUN_ID" brand-book`. The journey makes a project, confirms the Audience part, opens the book, downloads `brand.md` (front matter `format: 1`, status `draft`, `D1` and `D2` approved), imports it with replace and downloads again: the two files are byte-identical.
- **Language.** `drive.mjs "$RUN_ID" brand-language` changes an empty book from the interview, then translates an approved one and accepts it. On a `VERIFY_MODEL` instance the translation is real: read `2-compare.png`.
- **Check.** `drive.mjs "$RUN_ID" book-check` imports a book with two planted contradictions, stops once, then leaves one and solves the other, and checks that neither comes back. The scripted model knows one contradiction; the other is counted. A real model makes about one call per decision, six at a time.
- **Refusal.** The journey imports the same file with `D2` renamed `D1`. `import-issues` shows `decision D1 appears twice` with a line number, `imported` is absent, and a third export equals the first.
- **Proof.** `.verify/artifacts/<run-id>/brand-book/1-book.png`, `2-imported.png`, `3-refused.png` (with `.aria.txt`) and the exported `brand.md`.

## Gotchas

- The checker in the server is tested against the plugin's `brand.mjs check` in the unit tests (mutated files, no differences). The journey does not run the plugin itself.
- Approving and changing approved decisions is in [presentation](./presentation.md).
- Adding a draft decision to an approved, imported book returns its status to draft but does not raise `version`; the plugin's checker accepts that. Not covered here.
- CRLF line endings in an imported file come out as LF.
- The lines of a refused import, and every other sentence of the server, are shown in the language of the page. `tests/unit/locales.test.ts` reads the server's code and names a sentence without a Dutch or French text.
- A line under `Changes` is written in the language the book has at that moment (`D3 gewijzigd: …`, `D3 modifiée : …`); older lines stay as they were.

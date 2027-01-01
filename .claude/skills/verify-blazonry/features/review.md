# Review: a piece against the brand book

The page `/projects/<id>/review` (`Use` in the route, then `Review`) takes a text, an HTML, SVG or CSS file, or a [web page](./web-page.md) and answers every decision of the book with pass, fail or not testable, as `/branding:review` of the plugin does. The owner reviews; whoever may read the project can open the kept reports.

## Sub-features

- `measure` runs without a model: the core line spelled exactly (first Core message decision), the name spelled exactly (a spelling in another case is a blocker), colours outside the palette and fonts outside the brand (the port of the plugin's `check-palette`, parity-tested; fonts only in HTML), a file marked `This SVG is the logo` through the logo checks, and the limits a decision states in words: sentence length (`N words a sentence`) and a ban on exclamation marks, in Personality and tone and in Rules.
- `read` asks the model, when the instance has one, for the other decisions. The piece is data between markers, and the model is told what the script already settled so it does not repeat it; the answer is JSON, kept only for known decisions, and a failure needs a quote that is in the piece, else it is not testable. Without a model the report says `No model was used` and those decisions are not testable.
- `report` lists findings most severe first (blocker, major, minor, polish by section, as the plugin's checklist), each with the decision numbers, evidence and a fix, a coverage line per section with what could not be tested and why, and up to three beyond fixes. Findings about a draft decision say so. Reports are kept (newest 20), downloadable as Markdown, removable, and go into the zip as `reviews/<date>-<slug>.md`.

## Driving it with drive.mjs

Preconditions: a launched instance; the owner exists (`onboarding`, then `projects`).

- `node .claude/skills/verify-blazonry/scripts/drive.mjs "$RUN_ID" review`. The journey imports a full book, approves it, opens the page from the export page, reviews a text with the name in capitals (a blocker, 11 decisions answered), then an HTML file (the colour and the font found; the plugin's `check-palette.mjs` finds the same two problems), checks both reports in the zip and removes one. On a `VERIFY_MODEL` instance it also requires that the model's answer was readable and that every decision it was asked about got an answer.
- **Proof.** `.verify/artifacts/<run-id>/review/1-empty.png`, `2-text.png`, `3-html.png` (with `.aria.txt`) and `flyer.html`.

## Gotchas

- A passing report is not an approval: colours as shares, contrast, placement, imagery and logo use are not measured from text, and the report says so per section. Images and office files are not read.
- The model only reads text: it passes nothing it could not check, but its readings of tone are a second opinion for the owner, not a verdict.
- The file is read as text in the browser and never opened or run; only the report that quotes it is stored.
- Decisions that cannot be counted from words (for example "short sentences") stay for the model.

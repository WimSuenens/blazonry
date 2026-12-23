# Own icons: concepts in three directions

The page `/projects/<id>/own-icons` (from `Icons`, then `Draw icons only this brand has`) holds the icons only this brand has: four to eight concepts the owner names, each drawn by the model in three style directions (A geometric, B organic, C angular), of which the owner keeps one drawing per concept.

## Sub-features

- `rules` (`own-rules`) says the grid and stroke the icons are drawn on and where they come from: the measured library set, an own set already in the book, or the stroke the Imagery decisions name. With none of them (`own-no-rules`) nothing can be drawn: the grid and the stroke are decisions of the book, not choices of this page.
- `draw` (`Draw the concepts`, owner only, rate limited) takes four to eight concepts, one per line (made into lower-case words joined by hyphens, as a file name), and asks the model for every concept in the three directions. Each icon is checked by the port of `check-icons` (grid, outline only, the stroke, one colour, centre lines inside 2 to 22, no text or raster, one cap and join); what fails gets one repair round, and what still fails is dropped and named. Drawing again replaces the drawings that were not kept. Without a model the shapes are placeholders and the page says so (`own-placeholder`).
- `keep` (`Keep this set`) keeps one drawing per concept, from any direction (two directions can be merged). The kept set is checked as a set: a mix of line caps or joins is refused with the icons that differ. The book gets an `icons` item `source: custom`, `path: assets/icons`, the size and stroke, next to the library item.
- `show` is where the own icons appear: inline with `data-icon-set` in the presentation (slide 5) and the guide (Imagery), with a line that says they are a concept; in the zip as `assets/icons/<name>.svg`, `icons.svg` (the sprite) and `sheet.html` (the proof sheet: 24 and 64 px on both grounds), and a line in `README.txt`.

## Driving it with drive.mjs

Preconditions: a launched instance; the owner exists (`onboarding`, then `projects`).

- `node .claude/skills/verify-blazonry/scripts/drive.mjs "$RUN_ID" own-icons`. The journey sees that a book without a stroke cannot draw, imports a full book that names 1.5 px, approves it, tries two concepts (refused), draws four (12 drawings on the scripted instance, at least 8 on a `VERIFY_MODEL` instance), merges B into the set, keeps it, checks the book item, the presentation and the guide with the plugin's `check-showcase.mjs`, the zip (names), opens the proof sheet from the zip (8 figures), and removes the set.
- **Proof.** `.verify/artifacts/<run-id>/own-icons/1-no-stroke.png` to `4-proof-sheet.png` (with `.aria.txt`) and `sheet.html`.

## Gotchas

- A drawing passing the checks says nothing about meaning. A spike with claude-haiku-5-5 passed 60 of 60 icons first time, and still drew a cube for "wheel". The owner judges; a designer finishes (optical corrections, 16 and 32 px, resemblance to known marks).
- Drawings are shown as `<img>`: `currentColor` is black there. In the pages and the sprite it takes the colour of the text.
- Four to eight concepts, not up to twelve: the answer stays short enough for one call. Drawing again with other names replaces the unkept drawings.
- On a real model the drawing takes up to a minute.

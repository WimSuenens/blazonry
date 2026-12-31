# Shield

Next to every task stands the brand as it is now: a shield of eleven fields, one per section of the book, and a sheet in the brand's own colours and type. The list of projects is a wall of these shields.

## Sub-features

- `shield-fields` a field is `empty` (outline), `draft` (hatched) or `approved` (full), in `data-status`. A half-answered section is a draft with fewer lines, whatever is approved in it.
- `shield-colours` the shield is Sable until every decision in Colour is approved, and then takes the palette of the brand.
- `shield-sheet` the sheet shows the name, the core line, the colours, the fonts and the logo as soon as each exists, and marks what is not approved.
- `shield-open` a click on a field or a line of the sheet opens its decisions. The owner approves them there, one at a time or all drafts at once; the page next to it follows. Collaborators and a reading administrator see no approve buttons.
- `shield-wall` `/projects` shows each project as its shield.
- `shield-phone` below 1280 px wide, and on every width in the interview, the panel is a bar at the bottom that opens upward. In the interview the bar carries a small shield (`bar-shield`).

## How to get to it (user POV)

- Open a project: the panel is on every page of it.

## Driving it with drive.mjs

Preconditions:

- `onboarding` ran on this instance.

- **Run.** `node .claude/skills/verify-blazonry/scripts/drive.mjs "$RUN_ID" shield`.
- **Proof.** `.verify/artifacts/<run-id>/shield/1-one-answer.png` to `6-phone-panel.png`. The rule per field is covered by `tests/unit/shield.test.ts`.

## Gotchas

- On the Approve step the page itself has the button for all drafts, so the panel leaves its own out.
- The fields move for up to a second after a change: wait before reading a colour or taking a picture.
- An uploaded font is shown in the sheet only when it is open and its licence text is saved, the same rule as for the files.

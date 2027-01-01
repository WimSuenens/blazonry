# Scene

Next to the interview stands the first encounter of a customer with the brand: a technical drawing of a website, a van or a shop. It starts hatched and grows with every decision.

## Sub-features

- `scene-slots` a part of the drawing (`data-slot`) is `open` (hatched), `draft` (a dashed line: on the table, not written), `approved` or `review` (hatched over its text), in `data-status`. The buying situation stands above the drawing (`scene-moment`), the alternatives below it (`scene-alternatives`).
- `scene-preview` an answer is drawn while it is typed or chosen, and the lines of a proposal too. Nothing of that is stored.
- `scene-cause` under the drawing stands which decisions changed what. A click on a number opens the decision (`scene-decision`); `scene-list` holds all of them as text, for the keyboard, a screen reader and a phone.
- `scene-direction` after Personality and tone the owner chooses between three layouts in grey (`direction-card`, `scene-variant`). The next question waits for it. `Decide later` asks again the next time the interview starts; `Change the direction` is always there after a choice.
- `scene-palettes` the palettes of a card stand next to each other on the same drawing. A click on one chooses it on the card.
- `scene-typefaces` the pairs of typefaces of a card stand next to each other too, in their own letters, on the card (`letters-heading`, `letters-body`) and on the drawing. The proposal and the drawing keep them after the choice.
- `scene-letters` the letters of an open font without a file come from this server (`GET /api/fonts/<family>?weight=400|600`, from Fontsource through jsDelivr; 204 when they cannot be had). The page then says which typeface it does not show, with a link to the font files.
- `scene-conflict` what contradicts each other has a red outline (`data-wrong`) until the owner has chosen.
- `scene-dressed` once there is a palette, the van, the shop, a message, a card and an invoice join in (`scene-more`).
- `scene-rewind` when every part is complete, a slider and `Play it back` go through the decisions in order.

## How to get to it (user POV)

- Open a project and choose Decide. From 1280 px wide the drawing stands on the right; below that it stands above the question. The brand panel is a bar at the bottom on this page.

## Driving it with drive.mjs

Preconditions:

- `onboarding` ran on this instance.

- **Run.** `node .claude/skills/verify-blazonry/scripts/drive.mjs "$RUN_ID" scene`; with `VERIFY_VIEWPORT=390x844` for a phone.
- **Proof.** `.verify/artifacts/<run-id>/scene/1-empty.png` to `13-no-letters.png`, `scene-Van.png` and `scene-Shop.png`. The rules are covered by `tests/unit/scene.test.ts`.

## Gotchas

- The first place the decision about the first meeting names is drawn, in English, Dutch or French. The buttons above the drawing show the other two; that choice is not stored.
- A part fades in for half a second: wait before taking a picture.
- A text that does not fit is cut with an ellipsis; the whole text stands in `scene-list`.
- A decision keeps its number when it is reworded, so going back in time shows the present text.
- The invoice and the card hold no price, number or address: nobody decided those.
- Fraunces, Inter and the typefaces of the example brands are in the app and are never looked up. `BLAZONRY_NO_LOOKUPS=true` switches the lookup off.
- An imported book does not say which decision settles what: the first decision of a section then stands in the first part of that section.

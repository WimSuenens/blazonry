# Interview

The owner of a project settles eleven topics in rounds. A round is one to three cards that belong together, shown one at a time and sent together. Then the page shows what was understood and the decisions of the topic; the owner's yes writes and approves them. There is no fixed number of questions: the server knows what each topic must yield (`server/interview/topics.ts`), the interviewer chooses the question.

## Sub-features

- `interview-start` starts a run and shows the first card of a round (`card-count`: `Card 1 of 3`), with `Next`, `Previous`, `Skip` and, on the last card, `Show what you understand`.
- `interview-accept` leaves the recommended answer in the box as it stands (`recommended` says so, and where it comes from). On a card with options the recommended one is selected and says so, also when the model words it differently (`app/utils/options.ts`).
- `interview-proposal` (`proposal`) shows the understood sentence and one line per decision (`proposed`), each with `Edit` except a line that writes a name, colours or fonts. `Confirm and approve` for the owner, `Confirm` for a collaborator (drafts). `Previous` goes back to the cards; without cards, `Change something` takes a sentence. Nothing is written before the yes.
- `interview-hints` (`hint`) for why the work matters, the values and the traits: no recommendation and no ready answers, three hints one at a time, then an example from another trade.
- `interview-options` (`option`) a palette, type pair or sign is a card alone, with options, swatches and the measured text contrast, and `Something else`.
- `interview-details` production details are not asked but derived; a topic with nothing but details comes as `Do these details hold?`.
- `interview-assumptions` a statement about customers is an assumption unless `We asked customers this.` is ticked; `/brand` shows it (`assumption`) until the owner presses `Mark as checked`. At the end `customer-questions` holds five questions for five customers.
- `interview-contradictions` (`contradiction`) the owner's yes first compares the new lines with each other and with the book (`comparing`). Two decisions that cannot both hold are shown side by side (`party`) with ready solutions (`solution`), `Reword it myself` and `Both hold, change nothing`. A collaborator cannot reword the owner's decision and gets `Leave it to the owner`. Nothing is written before the choice. When the comparison fails, the lines are written and `not-compared` says it was not complete.
- `interview-review` (`reviews`, `to-review`) a decision that rests on one that changed or went waits for another look: `Still holds`, `Change`, or `Mark all as still right`. On `/brand` it is `review-again`.
- `interview-edit` replaces the answer with the owner's own text.
- `interview-why` opens the note that says why the question is asked.
- `interview-skip` skips the card: nothing is written, what it asked for is named as put aside and comes back only when nothing else is open.
- `interview-progress` shows `<n> of 11 parts complete.` and the decisions written so far. A collaborator sees the parts handed to them.
- `interview-gaps` (`topic-gaps`) names what is missing: every part before the start, only the part in hand after it (`Still needed: ...`, `Put aside: ...`).
- `interview-links` a decision remembers the earlier decisions it rests on; `/brand` shows `Rests on D1, D4` with a link to each. Removing a decision opens its gap again.
- `interview-stopped` says in plain words why a run stopped (a refused key, no key and the fallback off) and offers `Try again`; no card is left on screen. A run that ends without a card shows what the model said (`agent-said`) and `Continue the interview`.
- `interview-open` cards have no recommendation when the project has neither context nor decisions: an empty `Your answer`, and `Next` stays off until it is filled. See [context](./context.md).
- `interview-order` goes Audience, Purpose, Positioning, Personality and tone, Core message, Naming, Colour, Type, Logo, Imagery, Rules; a topic waits for the ones its recommendations rest on (`waitsFor`).
- `colours-shown` a hex value in a decision, an option or a proposal is a swatch on screen (`colour`), with the value in its title and for a screen reader (`app/components/BrandText.vue`). `brand.md`, the presentation and the guide keep the value as text. Findings of a review keep it too.
- `french-spaces` in French, the space before `? ! : ;` and inside `« »` does not break, in the app and in the files made from the book. Only on screen: `brand.md` keeps the ordinary space (`server/interview/typeset.ts`, `tests/unit/typeset.test.ts`). `VERIFY_ONLY=words-fr` holds a French conversation with a real model, to be read by a person (paid).

## How to get to it (user POV)

- Sign in with a passkey (owner), open `/projects`, open a project and follow `Start the interview`, then press `Start the interview` on `/projects/<id>/interview`. A visitor who is not signed in is sent to `/login` first. An administrator without a grant has no access; one with a grant can read but not interview.

## Driving it with drive.mjs

Preconditions:

- A launched instance; `doctor.sh` passes.
- The owner exists with a passkey: `onboarding` ran on this instance. Each journey makes a project of its own, so the first card is always `Who buys?`. Journeys that take a recommendation add context to their project first. `answerRound` and `confirm` in `drive.mjs` answer a round and say yes.

- **Waiting.** While the next question is being prepared, `interview-working` (`role="status"`) shows a turning icon and the words; the icon stands still under `prefers-reduced-motion`. The accept, edit journeys hold the first run back to see it (`0-waiting.png`).
- **Accept.** `node .claude/skills/verify-blazonry/scripts/drive.mjs "$RUN_ID" interview-accept`. Three cards, a proposal with three lines and no `decision` yet, `Previous` with the answers still there, one line ticked as checked, then `Confirm and approve`: three decisions, `approved`, `1 of 11 parts complete.`, a purpose card with four hints and no recommendation, and two assumptions on `/brand` of which one is marked as checked.
- **Edit.** `... "$RUN_ID" interview-edit`. The same path with an answer of the owner's own on the first card.
- **Why and skip.** `... "$RUN_ID" interview-skip-why`. The note is closed until `Why do we ask this?` is pressed, then `why` shows the reason. A skipped card is not in the proposal (two lines), the exported `brand.md` holds no decision, and the gaps read `Still needed: the buying situation, the first meeting. Put aside: who buys.`
- **Topics.** `... "$RUN_ID" topics`. The whole interview: eleven parts named before the start and no count of questions, one part in hand, rounds of at most three, the palette alone with its contrast (the second is chosen and is the one in the book), Imagery and Rules confirmed together, `11 of 11 parts complete.`, five customer questions, `Rests on D1, D4` in the book, a removed decision that opens its gap, and a book that is `status: approved` after the last yes.
- **Contradictions.** `... "$RUN_ID" contradictions`. A core line "every day" against "Nobody works on Sunday": both shown, nothing written, `Previous` and own words, then `Keep the new line` rewords D4 and marks what rests on it, in the interview and on `/brand`. In a second project what the company does is a sentence of 24 words: the rule of 18 words names it, and own words settle it.
- **Failures.** `... "$RUN_ID" interview-failures`, on an instance launched with `VERIFY_MODEL=anthropic/claude-haiku-5-5` and a dummy `ANTHROPIC_API_KEY` (no call that costs anything is made). With an invalid key in the owner's slot the alert reads `The model provider refused the key. Ask the administrator to check it.`; with no key and the fallback off, `No model key is set for you. Ask the admin.` Both show `Try again`, no raw JSON and no card.
- **Real model.** `real-model` is a smoke test, not part of the sequence: launch with `VERIFY_MODEL=<provider/model>`, run `onboarding` and `projects`, then run it with the provider key in the environment (`set -a; . ./.env; set +a`). `VERIFY_HEADED=1` opens a visible browser. It records `cards.json` and a `brand-<run>.md` per project and scans its evidence for the key. It asserts on what the model did, not on its wording. The conversation `topics` starts with a thin answer, confirms every proposal as it stands (`VERIFY_TURNS`, default 12, counts rounds and proposals) and records `links` and `progress` in `cards.json`; read them yourself. The conversation `face` starts with the first six topics given and goes through Colour, Type and Logo: options with swatches, and proposals that write colours and fonts. `VERIFY_ONLY=topics` or `VERIFY_ONLY=face` plays only that one. The run stops as soon as the page shows an alert.
- **Proof.** `.verify/artifacts/<run-id>/<journey>/1-question-card.png`, `2-proposal.png`, `3-decision-written.png`, `4-assumptions.png` (with `.aria.txt`) and the runs as `agent-run-<n>.sse`.

## Gotchas

- The scripted checker knows one contradiction (`server/utils/checker.ts`). What a script can count (words per sentence, exclamation marks, forbidden words, colours outside the palette) is checked with any model: in what stands between quotation marks, and in the whole text of what the company does (`purpose.problem`) and of the core line. How well a real model finds the others: `EVAL_MODEL=<provider/model> pnpm vitest run tests/unit/contradict-model.test.ts` with the provider key in the environment (23 lines, about 60 short calls; skipped otherwise). Read `.verify/artifacts/contradictions.txt` afterwards.
- `Keep both, with an exception` is offered only after a second reading finds the exception sound, so it is often absent with a real model. A way out that gives way to the other line is read once more too: when the two still clash, it is not offered. So is one with a number that no decision holds (counted by a script) or a fact that nobody decided. What was turned down goes back to the model once, with the reason.
- A contradiction without a usable solution is asked for once more, by itself. When that gives nothing, `Reword it myself` is what is left.
- Purpose, values, proof and core line are written as the company says them to a customer ("We repair within a day"), because the drawing shows them on a website or a door. Whether a model keeps to that is read in the `real-model` journey: `VERIFY_ONLY=words` and `VERIFY_ONLY=core`.
- Only the interview compares. A text changed on `/brand` or a file that is imported is not compared; a change there does mark what rests on it.
- The scripted model asks each need once and gives fixed answers: it never asks an extra or a follow-up, and never settles two needs with one line, so nothing here proves the quality of a real model's recommendations, options or proposals. Only a run with a real model and a key would.
- The server acts on the owner's word before the model runs (`server/interview/answers.ts`): it skips, keeps answers and writes the lines that were on screen. So that holds with any model.
- An approved decision is changed on `/brand`, with a reason, not here.
- Projects from before the topics are covered by unit tests (`session.test.ts`), not by a journey.
- The model's own thinking is not sent back (`withoutReasoning`): the adapter reorders it when a run has several steps, and Anthropic then refuses every next run. Only a real model shows this.
- The example answers in `topics.ts` are for the scripted model only. A real model copied facts from them.

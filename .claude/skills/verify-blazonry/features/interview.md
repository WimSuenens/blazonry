# Interview

The owner of a project settles eleven topics, one card at a time. There is no fixed number of questions: the server knows what each topic must yield (`server/interview/topics.ts`), the interviewer chooses the question. Each answer becomes a numbered draft decision in the project's brand book. A card carries a recommended answer and a closed note, "Why do we ask this?".

## Sub-features

- `interview-start` starts a run and shows the question card (title, body, recommended answer).
- `interview-accept` takes the recommendation as the answer.
- `interview-edit` replaces the answer with the owner's own text first.
- `interview-why` opens the note that says why the question is asked.
- `interview-skip` skips the card: nothing is written, what it asked for is named as put aside and comes back only when nothing else is open.
- `interview-progress` shows `<n> of 11 parts complete.` and the decisions written so far. A collaborator sees the parts handed to them.
- `interview-gaps` (`topic-gaps`) names what is missing: every part before the start, only the part in hand after it (`Still needed: ...`, `Put aside: ...`).
- `interview-links` a decision remembers the earlier decisions it rests on; `/brand` shows `Rests on D1, D4` with a link to each. Removing a decision opens its gap again.
- `interview-stopped` says in plain words why a run stopped (a refused key, no key and the fallback off) and offers `Try again`; no card is left on screen.
- `interview-open` a card without a recommendation is shown when the project has neither context nor decisions: no `Recommended answer`, a textbox `Your answer`, `Use my answer` and `Skip`. See [context](./context.md).
- `interview-order` goes Audience, Purpose, Positioning, Personality and tone, Core message, Naming, Colour, Type, Logo, Imagery, Rules; a topic waits for the ones its recommendations rest on (`waitsFor`).

## How to get to it (user POV)

- Sign in with a passkey (owner), open `/projects`, open a project and follow `Start the interview`, then press `Start the interview` on `/projects/<id>/interview`. A visitor who is not signed in is sent to `/login` first. An administrator without a grant has no access; one with a grant can read but not interview.

## Driving it with drive.mjs

Preconditions:

- A launched instance; `doctor.sh` passes.
- The owner exists with a passkey: `onboarding` ran on this instance. Each journey makes a project of its own, so the first card is always `Who buys?`. Journeys that accept a recommendation add context to their project first: without it the card is open.

- **Waiting.** While the next question is being prepared, `interview-working` (`role="status"`) shows a turning icon and the words; the icon stands still under `prefers-reduced-motion`. The accept, edit journeys hold the first run back to see it (`0-waiting.png`).
- **Accept.** `node .claude/skills/verify-blazonry/scripts/drive.mjs "$RUN_ID" interview-accept`. After `Accept recommendation` the status line reads `Written down as a draft decision.`, one `decision` shows the recommended text and `draft`, the progress reads `0 of 11 parts complete.` and the next card is `What had just happened?`.
- **Edit.** `... "$RUN_ID" interview-edit`. After `Edit`, a textbox named `Your answer` appears; after `Use my answer` the decision shows `We fix bikes within two working days.`
- **Why and skip.** `... "$RUN_ID" interview-skip-why`. The note is closed until `Why do we ask this?` is pressed, then `why` shows the reason. `Skip` writes no decision (the exported `brand.md` holds none), the gaps read `Still needed: the buying situation, the first meeting. Put aside: who buys.` and the next card is shown.
- **Topics.** `... "$RUN_ID" topics`. Accepts every card to the end: eleven parts named before the start and no count of questions, one part in hand, `11 of 11 parts complete.`, `Rests on D1, D4` in the book, a removed decision that opens its gap, and a book that is `status: approved` after approving all.
- **Failures.** `... "$RUN_ID" interview-failures`, on an instance launched with `VERIFY_MODEL=anthropic/claude-haiku-5-5` and a dummy `ANTHROPIC_API_KEY` (no call that costs anything is made). With an invalid key in the owner's slot the alert reads `The model provider refused the key. Ask the administrator to check it.`; with no key and the fallback off, `No model key is set for you. Ask the admin.` Both show `Try again`, no raw JSON and no card.
- **Real model.** `real-model` is a smoke test, not part of the sequence: launch with `VERIFY_MODEL=<provider/model>`, run `onboarding` and `projects`, then run it with the provider key in the environment (`set -a; . ./.env; set +a`). `VERIFY_HEADED=1` opens a visible browser. It records `cards.json` and a `brand-<run>.md` per project and scans its evidence for the key. It asserts on what the model did, not on its wording. The conversation `topics` gives a thin answer and an answer that settles several needs, and records `links` and `progress` in `cards.json`; read them yourself. `VERIFY_ONLY=topics` plays only that one. The run stops as soon as the page shows an alert.
- **Proof.** `.verify/artifacts/<run-id>/<journey>/1-question-card.png`, `2-decision-written.png` (with `.aria.txt`) and `agent-run-1.sse`, `agent-run-2.sse`. The second transcript holds the `TOOL_CALL_RESULT` of `write_decision` with the decision id and `draft`.

## Gotchas

- The scripted model asks the first need of each topic, once, and gives fixed answers: it never asks an extra or a follow-up, and never settles two needs with one answer, so nothing here proves the quality of a real model's recommendations, its follow-up questions or its translation of the "why" notes. Only a run with a real model and a key in a slot would.
- Skip is applied by the server before the model runs, so it holds with any model. The journey proves the server side with the scripted model.
- Approved decisions cannot be changed here: approval is slice 6.
- Projects from before the topics are covered by unit tests (`session.test.ts`), not by a journey.
- The model's own thinking is not sent back (`withoutReasoning`): the adapter reorders it when a run has several steps, and Anthropic then refuses every next run. Only a real model shows this.
- The example answers in `topics.ts` are for the scripted model only. A real model copied facts from them.

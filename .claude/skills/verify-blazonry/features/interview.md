# Interview

The owner of a project answers 36 questions of strategy and identity, one card at a time. Each answer becomes a numbered draft decision in the project's brand book. A card carries a recommended answer and a closed note, "Why do we ask this?".

## Sub-features

- `interview-start` starts a run and shows the question card (title, body, recommended answer).
- `interview-accept` takes the recommendation as the answer.
- `interview-edit` replaces the answer with the owner's own text first.
- `interview-why` opens the note that says why the question is asked.
- `interview-skip` skips the card: nothing is written, the question counts as skipped and comes back only when nothing else is open.
- `interview-progress` shows `<n> of 36 questions answered, <m> skipped.` and the decisions written so far.
- `interview-stopped` says in plain words why a run stopped (a refused key, no key and the fallback off) and offers `Try again`; no card is left on screen.
- `interview-open` a card without a recommendation is shown when the project has neither context nor decisions: no `Recommended answer`, a textbox `Your answer`, `Use my answer` and `Skip`. See [context](./context.md).
- `interview-order` follows the order of the branding plugin; Naming, Colour and Type wait for Audience, Personality and tone and Core message, Imagery waits for Colour.

## How to get to it (user POV)

- Sign in with a passkey (owner), open `/projects`, open a project and follow `Start the interview`, then press `Start the interview` on `/projects/<id>/interview`. A visitor who is not signed in is sent to `/login` first. An administrator without a grant has no access; one with a grant can read but not interview.

## Driving it with drive.mjs

Preconditions:

- A launched instance; `doctor.sh` passes.
- The owner exists with a passkey: `onboarding` ran on this instance. Each journey makes a project of its own, so the first card is always `Why does the company exist?`. Journeys that accept a recommendation add context to their project first: without it the card is open.

- **Waiting.** While the next question is being prepared, `interview-working` (`role="status"`) shows a turning icon and the words; the icon stands still under `prefers-reduced-motion`. The accept, edit journeys hold the first run back to see it (`0-waiting.png`).
- **Accept.** `node .claude/skills/verify-blazonry/scripts/drive.mjs "$RUN_ID" interview-accept`. After `Accept recommendation` the status line reads `Written down as a draft decision.`, one `decision` shows the recommended text and `draft`, the progress reads `1 of 36 questions answered, 0 skipped.` and the next card is `What will the company refuse?`.
- **Edit.** `... "$RUN_ID" interview-edit`. After `Edit`, a textbox named `Your answer` appears; after `Use my answer` the decision shows `We fix bikes within two working days.`
- **Why and skip.** `... "$RUN_ID" interview-skip-why`. The note is closed until `Why do we ask this?` is pressed, then `why` shows the reason. `Skip` writes no decision (the exported `brand.md` holds none), the progress reads `0 of 36 questions answered, 1 skipped.` and the next card is shown.
- **Failures.** `... "$RUN_ID" interview-failures`, on an instance launched with `VERIFY_MODEL=anthropic/claude-haiku-5-5` and a dummy `ANTHROPIC_API_KEY` (no call that costs anything is made). With an invalid key in the owner's slot the alert reads `The model provider refused the key. Ask the administrator to check it.`; with no key and the fallback off, `No model key is set for you. Ask the admin.` Both show `Try again`, no raw JSON and no card.
- **Real model.** `real-model` is a smoke test, not part of the sequence: launch with `VERIFY_MODEL=<provider/model>`, run `onboarding` and `projects`, then run it with the provider key in the environment (`set -a; . ./.env; set +a`). `VERIFY_HEADED=1` opens a visible browser. It records `cards.json` and a `brand-<run>.md` per project and scans its evidence for the key. It asserts on what the model did, not on its wording.
- **Proof.** `.verify/artifacts/<run-id>/<journey>/1-question-card.png`, `2-decision-written.png` (with `.aria.txt`) and `agent-run-1.sse`, `agent-run-2.sse`. The second transcript holds the `TOOL_CALL_RESULT` of `write_decision` with the decision id and `draft`.

## Gotchas

- The scripted model walks the real question bank but gives fixed answers, so nothing here proves the quality of a real model's recommendations, its follow-up questions or its translation of the "why" notes. Only a run with a real model and a key in a slot would.
- Skip is applied by the server before the model runs, so it holds with any model. The journey proves the server side with the scripted model.
- Approved decisions cannot be changed here: approval is slice 6.
- The Logo section is not part of the interview yet (slice 7).

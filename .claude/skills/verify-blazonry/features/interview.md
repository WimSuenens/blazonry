# Interview

The owner starts the interview, gets one question card with a recommended answer, accepts or edits it, and sees the answer written down as a draft decision.

## Sub-features

- `interview-start` starts a run and shows the question card (title, body, recommended answer).
- `interview-accept` takes the recommendation as the answer.
- `interview-edit` replaces the answer with the owner's own text first.
- `interview-skip` skips the card (see Gotchas).
- `interview-decision` lists the written decision with its number, status `draft`, section and text.

## How to get to it (user POV)

- Sign in with a passkey (owner), open `/spike` and choose the button `Start the interview`. A visitor who is not signed in is sent to `/login` first.

## Driving it with drive.mjs

Preconditions:

- A launched instance; `doctor.sh` passes.
- The owner exists with a passkey: `onboarding` ran on this instance. The journey signs in with that passkey before it opens `/spike`.
- The page `/spike` has not been used on this instance in the same browser session (each journey opens a fresh browser).

- **Accept.** `node .claude/skills/verify-blazonry/scripts/drive.mjs "$RUN_ID" interview-accept`. The card named `Why does the company exist?` appears; after `Accept recommendation` the status line reads `Written down as a draft decision.` and one `decision` shows the recommended text and `draft`; the card is gone.
- **Edit.** `... "$RUN_ID" interview-edit`. After `Edit`, a textbox named `Your answer` appears; after `Use my answer` the decision shows `We fix bikes within two working days.`
- **Proof.** `.verify/artifacts/<run-id>/<journey>/1-question-card.png`, `2-decision-written.png` (with `.aria.txt`) and `agent-run-1.sse`, `agent-run-2.sse`. The second transcript holds the `TOOL_CALL_RESULT` with the decision id and `draft`.

## Gotchas

- The scripted model asks the same question every time, so nothing here proves question variety. Only a real-model run would.
- `Skip` is wired in the page, but the scripted model turns a skip into a decision whose text is the JSON `{"skipped":true}`. That is a limit of the script, not the intended behaviour, so there is no skip journey. Add one when skip semantics are built (slice 5), and do not report skip as verified before.
- Decisions are in server memory: a restart empties them, and numbers keep counting within one instance.

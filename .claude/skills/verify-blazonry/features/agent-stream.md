# Agent stream

`POST /api/projects/<id>/interview` runs the project's interviewer and streams its AG-UI events as server-sent events. This is the contract the page depends on, and what any other AG-UI client would use.

## Sub-features

- `stream-gate` a request without a session is refused with HTTP 401 before anything runs.
- `stream-question` a run for a user message first looks up the state (`get_interview_state`), then ends with a tool call `ask_question` whose streamed arguments form the card (id, section, title, body, recommendation, why).
- `stream-answer` a run that carries the owner's answer (after the server's own look-up in the thread) writes a draft decision and says so.
- `stream-reject` input without a thread id is refused with HTTP 400.

## How to get to it (user POV)

- Sign in, then send `POST /api/projects/<id>/interview` with the session cookie, `content-type: application/json`, `accept: text/event-stream` and a body with `threadId`, `runId`, `messages` and `tools`. The page does this when the owner presses `Start the interview`.

## Driving it with drive.mjs

Preconditions:

- A launched instance; `doctor.sh` passes.
- The owner exists with a passkey (`onboarding` ran). The journey signs in in a browser, takes the session cookie, makes a project over `POST /api/projects` and sends it every request.

- **Not signed in.** The first request carries no cookie and gets HTTP 401 (`run-0-not-signed-in.txt`).
- **Question run.** `node .claude/skills/verify-blazonry/scripts/drive.mjs "$RUN_ID" agent-stream`. The first response is HTTP 200 `text/event-stream`; the first event is `RUN_STARTED`, the last `RUN_FINISHED`, and in between a `TOOL_CALL_START` named `ask_question` with arguments that hold the question id `purpose.problem`, the recommended answer and the reason.
- **Answer run.** The journey sends the tool result back. The stream holds a `TOOL_CALL_RESULT` whose content has an id `D<n>` and status `draft` (the look-up result is a second `TOOL_CALL_RESULT`), then the text `Written down as a draft decision.` (as `TEXT_MESSAGE_CHUNK` events), then `RUN_FINISHED`.
- **Rejection.** A body without `threadId` returns HTTP 400.
- **Proof.** `.verify/artifacts/<run-id>/agent-stream/run-1-question.txt`, `run-2-answer.txt` and `run-3-invalid.txt`, each starting with the HTTP status and content type.

## Gotchas

- The Mastra bridge sends text as `TEXT_MESSAGE_CHUNK`, not `TEXT_MESSAGE_CONTENT`. Assert on the chunk.
- This journey needs the built server: a traced build lacks Mastra's aliased AI SDK packages and fails the first run. The launch smoke test catches that.
- The journey adds one decision to a project of its own (`Verified over HTTP.`). The interviewer is made per request from the project and the person, so nothing is shared between requests but the database.
- With the scripted model no model key is needed. A real model with a key saved in a user's slot is not proved here: see [admin keys](./admin-keys.md).

# Blazonry verification map

This directory is the maintained source for verifying the user-facing behaviour of Blazonry. Read this index before driving the app, then use the matching feature file as the recipe.

## Baseline preconditions

- Launch with `scripts/launch.sh`: a built server on a free port, the scripted model, empty in-memory state.
- Run `scripts/doctor.sh "$RUN_ID"` and require every line to pass before the first journey.
- Never drive an instance that this verification run did not start.
- One instance serves one run: decisions are numbered across the instance's life, so a second run on it sees higher numbers.

## Driving conventions

- Start every journey from a launched instance; each journey opens its own browser.
- Prefer ARIA roles and accessible names. The only test ids are `question-card`, `agent-said` and `decision`.
- Treat button names as literal: `Start the interview`, `Accept recommendation`, `Edit`, `Use my answer`, `Skip`.
- Read the page through `ariaSnapshot()`, never through CSS or DOM position.
- Run `cleanup.sh` at the end, also after a failure. It keeps the proof artifacts.

## Proof and skip reporting

- Capture the user action and the resulting state, not only the final screen.
- UI proof is an ARIA snapshot and a screenshot per step; every agent response is kept as an `.sse` transcript.
- A mutation is proved by a second view: the `TOOL_CALL_RESULT` of `write_decision` in the server's stream.
- Record the feature ID and the entry point with every artifact (`result.json` does).
- Report an unreachable path with the attempted command and the unmet precondition. Never report a skipped entry point as verified through another path.

## Features

- [Home](./home.md) covers the way into the app from `/`: the identity, the source link and the button to the interview spike.
- [Marketing page](./marketing.md) covers the page in English, Dutch and French: copy, pictures, language switch, layout and footer.
- [Interview](./interview.md) covers the question card: accept the recommendation, edit the answer, and the draft decision that follows.
- [Agent stream](./agent-stream.md) covers `POST /api/agent`: the AG-UI event stream, the tool-result round trip and the rejection of bad input.

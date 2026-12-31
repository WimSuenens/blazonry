# Delegation

The owner can hand a section of the brand book to a member of the project. That person interviews only that section; the owner interviews the rest. The owner can take a section back, the collaborator can hand it back.

## Sub-features

- `delegate-assign` the owner picks a member under `Hand <Section> to` on `/brand` and presses `Hand over`; the section shows `Handed to <name>.`
- `delegate-scope` the collaborator's interview holds only that section's questions and ends with `Every part is complete`.
- `delegate-wait` the owner, when what is left rests on a handed-over section, sees which sections are being answered by someone else.
- `delegate-continue` the owner goes on with the other sections.

## How to get to it (user POV)

- Owner: the brand book of a project, `Hand over`. Collaborator: the project's interview, after being invited.

## Driving it with drive.mjs

Preconditions:

- A launched instance, with `onboarding` and `projects` run on it (the journey uses the project `Bike shop` and the collaborator `Cas Collaborator`).
- The journey can run once per instance: a second run finds Audience already handed over and fails at `Hand Audience to`.

- **Run.** `node .claude/skills/verify-blazonry/scripts/drive.mjs "$RUN_ID" delegation`. The owner hands Audience over; a second browser signs in as the collaborator, whose progress reads `0 of 1 parts complete.`, answers the three cards and presses `Confirm`, which writes drafts, and reads `Every part is complete`; the collaborator gets 404 on a project that is not theirs; the owner starts the interview and gets `Why does the company exist?`; the book then shows four decisions under Audience.
- **Proof.** `.verify/artifacts/<run-id>/delegation/1-handed-over.png` to `4-audience-in-the-book.png` (with `.aria.txt`) and the run transcripts.

## Gotchas

- Not driven by this journey: the owner taking a section back, the collaborator handing it back, and removing a member who holds a section (all covered by unit tests only).
- The `waiting` message for the owner is covered by the Playwright test, not by a journey.

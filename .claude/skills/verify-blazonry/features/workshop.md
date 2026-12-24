# Workshop

Inside a project the app is a workshop: the route on the left, one task in the middle. The marketing header and footer are only on the marketing page; the other pages of the app have a plain bar.

## Sub-features

- `workshop-route` the rail shows five steps (Tell, Decide, Draw, Approve, Use) with their state: `data-state` is `empty`, `started` or `done`, drawn as an outline, lines or a full shield. A line under each step says how far it is.
- `workshop-next` the project page opens with the one next step. A page shows a link to the next step when that step lies further on the route.
- `workshop-open` no step is locked: every step opens its first page, and the step you are in lists all its pages.
- `workshop-live` the route is read again after every change to the project, without a reload.
- `workshop-phone` on a narrow screen the route is a bar that stays on top, and nothing scrolls sideways.
- `workshop-arrival` signing in with exactly one project leads to its next step; otherwise to the list (e2e, `onboarding.spec.ts`).

## How to get to it (user POV)

- Sign in and open a project.

## Driving it with drive.mjs

Preconditions:

- `onboarding` ran on this instance.

- **Run.** `node .claude/skills/verify-blazonry/scripts/drive.mjs "$RUN_ID" workshop`.
- **Proof.** `.verify/artifacts/<run-id>/workshop/1-new-project.png`, `2-told.png`, `3-deciding.png`, `4-phone*.png`, each with `.aria.txt`. The order of the steps is covered by `tests/unit/journey.test.ts`.

## Gotchas

- `page-<path>` exists only in the wide rail, and only for the step you are in.
- Importing a book marks the questions of every section with a decision as answered, so its next step is Draw, or Use when it is approved.

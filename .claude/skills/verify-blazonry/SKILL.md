---
name: verify-blazonry
description: Launch the built Blazonry app (Nuxt 4 server with the Mastra interviewer behind AG-UI), drive its real user paths in a browser and over HTTP, and capture proof. Use when a change to app/, server/ or nuxt.config.ts needs showing that it works, after every slice, or when something looks broken in a built server.
---

# Verify Blazonry

Blazonry is a Nuxt 4 app: pages in `app/`, one streaming route per project, `POST /api/projects/<id>/interview`, in `server/` that runs a Mastra agent and speaks AG-UI over server-sent events. Verification drives the **built** server (`.output/`), not `pnpm dev`: a traced build once failed on the first agent call while dev and the unit tests passed.

Every command runs from the repo root. Each launch is its own instance (free port, own state under `.verify/`), so two runs never share anything and you never drive a server you did not start.

## Launch

```
.claude/skills/verify-blazonry/scripts/launch.sh          # builds first; add --no-build to reuse .output
```

It starts `node .output/server/index.mjs` on a free port with `BLAZONRY_MODEL` empty (the scripted model: no provider key, no cost, fixed answers), its own empty data directory (`.verify/runs/<run-id>/data`) and its own setup token (kept in `state.json`). The marketing page is on (`VERIFY_MARKETING=false` turns it off, as in a normal installation). The URL uses `localhost`, because a passkey needs a domain name. It returns only when the session route answers, `/login` answers and the agent route refuses a visitor who is not signed in, and prints `RUN_ID=`, `URL=` and `STATE=`. A run of the agent itself needs a signed-in user, so the journeys prove it. Keep the `RUN_ID`: every other step takes it. A failed launch prints the server log and stops what it started.

Accounts, projects and keys live in the instance's own SQLite database; so do the brand books (one structured document per project), the answered and skipped questions and the section hand-overs. A fresh launch starts empty.

## Doctor

```
.claude/skills/verify-blazonry/scripts/doctor.sh "$RUN_ID"
```

Read-only. Passes when the recorded process is alive and is our server, the port belongs to that pid, `/`, `/nl`, `/fr`, `/login` and `/setup` answer 200, the session route answers, the interview route and the project list refuse a visitor who is not signed in, the data directory holds a database and a secret file of mode 600, and the build is not older than `app/`, `server/`, `i18n/`, `public/`, `scripts/`, `branding/brand.tokens.json`, `nuxt.config.ts`, `package.json` or the lockfile. Run it first whenever anything looks off. A stale build fails it: rebuild before you believe any proof.

## Drive

```
node .claude/skills/verify-blazonry/scripts/drive.mjs "$RUN_ID" <journey>
```

| Journey | Feature | Entry point |
|---|---|---|
| `onboarding` | [accounts](features/accounts.md) | browser `/setup`, invitation link, `/login` (run first, once per instance) |
| `projects` | [projects](features/projects.md) | browser `/projects`, project page, invitation link |
| `workshop` | [workshop](features/workshop.md) | owner, a new project: the route in the rail, the next step, every page of a step, a phone |
| `shield` | [shield](features/shield.md) | owner, the brand panel next to a task (approve in it), the list of projects, a phone |
| `key-slots` | [admin-keys](features/admin-keys.md) | browser `/admin` |
| `account` | [accounts](features/accounts.md) | browser `/account`, recovery link |
| `hero-demo` | [marketing](features/marketing.md) | browser `/`, `/nl`, `/fr`, the three example brands in the hero |
| `front-door` | [marketing](features/marketing.md) | browser `/` with the marketing page off (its own instance: `VERIFY_MARKETING=false launch.sh`, then `onboarding`) |
| `web-page` | [web-page](features/web-page.md) | browser `/projects/<id>/review`, a page by its address (its own instance: `VERIFY_ALLOW_PRIVATE=true launch.sh`, then `onboarding`) |
| `home` | [home](features/home.md) | browser `/`, header button as a visitor |
| `marketing-locales` | [marketing](features/marketing.md) | browser `/`, `/nl`, `/fr`, header language links |
| `topics` | [interview](features/interview.md) | owner, a new project from the first card to the last, then `/brand` |
| `interview-accept` | [interview](features/interview.md) | owner, a new project's `/interview`: a round, the proposal, "Confirm and approve", then the assumptions on `/brand` |
| `interview-edit` | [interview](features/interview.md) | owner, the same with an answer of the owner's own |
| `interview-skip-why` | [interview](features/interview.md) | owner, "Why do we ask this?", "Skip" |
| `contradictions` | [interview](features/interview.md) | owner, a new project's `/interview` with two decisions that cannot both hold, then `/brand` |
| `scene` | [scene](features/scene.md) | owner, a new project's `/interview`: the drawing from empty to complete, three directions, back in time |
| `context` | [context](features/context.md) | owner, a new project's `/context`, then `/interview` |
| `context-document` | [context](features/context.md) | owner, a new project's `/context`, "Add a document" |
| `delegation` | [delegation](features/delegation.md) | owner hands Audience to the collaborator on `/brand`; the collaborator answers; the owner goes on (once per instance, after `projects`) |
| `brand-book` | [brand-book](features/brand-book.md) | owner, `/brand`, "Export brand.md", "Import the file" |
| `brand-language` | [brand-book](features/brand-book.md) | owner, `/interview` in another language, then `/brand`, "Change the language" |
| `presentation` | [presentation](features/presentation.md) | owner, `/brand` ("Approve", "Edit" with a reason), `/presentation` ("Download the presentation", "Add the file"), then the downloaded file |
| `export` | [export](features/export.md) | owner, `/export` ("Download the branding folder", style guide, tokens) and `/fonts` (font file, licence text) |
| `logo` | [logo](features/logo.md) | owner, `/logo` (upload a file, draw three concepts, use one), then the presentation, the guide and the zip |
| `icons` | [icons](features/icons.md) | owner, `/icons` (measure a set, use it), then the presentation, the guide and the zip (needs the network for Lucide) |
| `own-icons` | [own-icons](features/own-icons.md) | owner, `/own-icons` (name concepts, draw, keep one drawing each), then the presentation, the guide and the zip |
| `templates` | [templates](features/templates.md) | owner, `/templates` (choose a layout and a comment per template), then the template files, the guide and the zip |
| `review` | [review](features/review.md) | owner, `/review` (paste a text, add an HTML file), then the kept reports and the zip |
| `agent-stream` | [agent-stream](features/agent-stream.md) | HTTP `POST /api/projects/<id>/interview`, with and without a session |

The image is proved by `scripts/docker-smoke.sh` (see [deployment](features/deployment.md)): it builds the image, drives the first journeys against the container and checks that a new container on the same volume is the same installation.

Read [features/README.md](features/README.md) before driving: it holds the baseline and conventions, and each feature file says what proves it. Selectors are ARIA roles and accessible names, plus the `data-testid` values `hero-demo`, `hero-ask`, `hero-decided`, `hero-copied`, `hero-together`, `option-<n>`, `example-<slug>`, `example-stage`, `example-caption`, `figure-<part>`, `given-answer`, `example-download`, `question-card`, `card-count`, `recommended`, `option`, `hint`, `proposal`, `proposed`, `understood`, `derived`, `proposed-colours`, `contradiction`, `party`, `solution`, `comparing`, `not-compared`, `reviews`, `to-review`, `cause`, `review-again`, `customer-questions`, `assumption`, `start-form`, `start-saved`, `why`, `no-context`, `context-source`, `context-extract`, `context-saved`, `context-empty`, `agent-said`, `interview-working`, `shield`, `shield-count`, `brand-panel`, `brand-panel-handle`, `brand-sheet`, `sheet-<key>`, `panel-section`, `panel-decision`, `panel-back`, `panel-approve-all`, `step-<id>`, `hint-<id>`, `page-<path>`, `next-step`, `journey-onward`, `rail-project`, `projects-empty`, `projects-invite-owner`, `open-invitation`, `key-form`, `decision`, `progress`, `phase`, `book-facts`, `section-<key>`, `section-done`, `approve-all`, `download-presentation`, `presentation-frame`, `presentation-facts`, `feedback`, `feedback-added`, `feedback-decision`, `download-bundle`, `export-facts`, `export-<key>`, `guide-needs-approval`, `guide-frame`, `font`, `font-state`, `logo-none`, `logo-status`, `logo-variant`, `logo-draw`, `logo-concept`, `logo-use`, `logo-error`, `logo-saved`, `icons-none`, `icons-decided`, `icons-current`, `icons-error`, `icons-saved`, `icon-set`, `icon-result`, `icon-measured`, `icon-verdict`, `icon-use`, `own-icons-link`, `own-rules`, `own-no-rules`, `own-concepts`, `own-draw`, `own-error`, `own-saved`, `own-placeholder`, `own-matrix`, `own-row`, `own-cell`, `own-save`, `own-kept`, `own-icon`, `own-none`, `review-title`, `review-text`, `review-file`, `review-as-logo`, `review-run`, `review-error`, `review-result`, `review-summary`, `review-note`, `review-finding`, `review-none`, `review-coverage`, `review-kept`, `review-open-<ref>`, `review-remove-<ref>`, `templates-draft`, `templates-not-ready`, `templates-saved`, `templates-error`, `template-type`, `layout-<type>-<layout>`, `note-<type>`, `choose-<type>`, `remove-<type>`, `chosen-<type>`, `assignee`, `imported`, `import-issues`, `invitation-link`, `person`, `project`, `grant-state` and `read-only`. The Playwright suite rebuilds `.output`, so never run it while an instance is up: the instance then misses files (HTTP 404 on chunks). Two instances next to each other are fine. Each browser has a virtual passkey device; the passkeys of the people each journey makes are kept in `.verify/runs/<run-id>/people.json`, so run the journeys in the order of the table (`onboarding` first). Exit code 0 means every assertion held.

`pnpm test:e2e` and `pnpm vitest run` are the repo's own tests. They start their own server on port 3100, with their own data directory (`.data-e2e`) and setup token, and stay green independently; they are not proof for a verification run.

**Other browsers.** `VERIFY_BROWSER=webkit` (or `firefox`) before the command runs a journey there. Run `onboarding` and `account` in Chromium first: they make passkeys, and only Chromium has a virtual one. `projects` runs in any browser, with the joining done by a Chromium beside it. The other journeys sign in beside it in Chromium and take the session over. `E2E_BROWSER` does the same for `pnpm test:e2e`, and CI runs both browsers. Playwright's Firefox does not start on macOS 27 (`Could not find profile folder`): leave it to CI.

## Evidence

Each journey writes to `.verify/artifacts/<run-id>/<journey>/`: an ARIA snapshot (with the URL) and a full-page screenshot per step, every interview run's response as `agent-run-<n>.sse`, and `result.json` with the feature ID, the entry point and the verdict.

- Exercise the user path: click the buttons, send the HTTP request. Never call internals, and never seed state through anything but the UI or the route.
- Capture the action and the result: the question card before the answer, the decision after it.
- Verify the side effect with a second view: the `write_decision` result in the server's own stream (`TOOL_CALL_RESULT` with the decision id and `draft`), next to what the page shows.
- The scripted model is the one allowed substitution: it replaces the paid provider. A real-model run is a separate proof (`BLAZONRY_MODEL` plus its key, never written to disk) and is not claimed unless it ran.

## Cleanup

```
.claude/skills/verify-blazonry/scripts/cleanup.sh "$RUN_ID"
```

Stops the process recorded for that run (checked to be our server first, never by name), removes `.verify/runs/<run-id>/`, and copies the server log and state next to the artifacts. The artifacts stay. After a failed attempt, run cleanup before launching again, so no port or process is left behind.

## Helpers

| Script | Use |
|---|---|
| `scripts/launch.sh [--no-build]` | build and start an instance, wait until usable |
| `scripts/doctor.sh <run-id>` | read-only health check |
| `scripts/drive.mjs <run-id> <journey>` | run one journey and write the proof |
| `scripts/cleanup.sh <run-id>` | stop the instance, keep the evidence |

## Keeping it honest

This skill is part of the work. A slice that adds or changes a user-facing path ends with its feature file in `features/` written or updated, a journey in `drive.mjs` for it, and one green run of that journey. A journey that fails because a precondition is missing reports that; it is never weakened to pass. `/pstack:maintain-verification-skill` audits the map against the app.

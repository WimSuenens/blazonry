# Blazonry verification map

This directory is the maintained source for verifying the user-facing behaviour of Blazonry. Read this index before driving the app, then use the matching feature file as the recipe.

## Baseline preconditions

- Launch with `scripts/launch.sh`: a built server on `http://localhost:<free port>`, the scripted model, and an empty database and setup token of its own under `.verify/runs/<run-id>/`.
- Run `scripts/doctor.sh "$RUN_ID"` and require every line to pass before the first journey.
- Never drive an instance that this verification run did not start.
- One instance serves one run. Journeys depend on each other through the people they make: run `onboarding` first, then `projects`, `key-slots`, `account`, then the rest (`home` needs the administrator that `onboarding` makes). `onboarding` and `delegation` can run once per instance; every other interview journey makes a project of its own.

## Driving conventions

- Start every journey from a launched instance; each journey opens its own browser.
- Prefer ARIA roles and accessible names. The only test ids are `scene` and its parts (see [scene](./scene.md)), `direction-card`, `question-card`, `card-count`, `recommended`, `option`, `hint`, `proposal`, `proposed`, `understood`, `derived`, `proposed-colours`, `contradiction`, `party`, `solution`, `comparing`, `not-compared`, `reviews`, `to-review`, `cause`, `review-again`, `customer-questions`, `assumption`, `start-form`, `start-saved`, `why`, `no-context`, `context-source`, `context-extract`, `context-saved`, `context-empty`, `agent-said`, `interview-working`, `shield`, `shield-count`, `brand-panel`, `brand-panel-handle`, `brand-sheet`, `sheet-<key>`, `panel-section`, `panel-decision`, `panel-back`, `panel-approve-all`, `step-<id>`, `hint-<id>`, `page-<path>`, `next-step`, `journey-onward`, `rail-project`, `projects-empty`, `projects-invite-owner`, `decision`, `comments`, `comment`, `reply`, `taken`, `taking`, `earlier-text`, `new-comment`, `comment-form`, `closed-comments`, `comments-book`, `comments-gone`, `comment-count`, `open-comments`, `rail-comments`, `new-mark`, `new-comment-mark`, `reader-feedback`, `progress`, `phase`, `book-facts`, `section-<key>`, `section-done`, `approve-all`, `download-presentation`, `presentation-frame`, `presentation-facts`, `feedback`, `feedback-added`, `feedback-decision`, `download-bundle`, `export-facts`, `export-<key>`, `guide-needs-approval`, `guide-frame`, `font`, `font-state`, `logo-none`, `logo-status`, `logo-variant`, `logo-draw`, `logo-concept`, `logo-use`, `logo-error`, `logo-saved`, `icons-none`, `icons-decided`, `icons-current`, `icons-error`, `icons-saved`, `icon-set`, `icon-result`, `icon-measured`, `icon-verdict`, `icon-use`, `own-icons-link`, `own-rules`, `own-no-rules`, `own-concepts`, `own-draw`, `own-error`, `own-saved`, `own-placeholder`, `own-matrix`, `own-row`, `own-cell`, `own-save`, `own-kept`, `own-icon`, `own-none`, `review-title`, `review-text`, `review-file`, `review-how-<kind>`, `review-address`, `review-cut`, `review-page`, `review-again-page`, `review-swatch`, `working`, `review-as-logo`, `review-run`, `review-error`, `review-result`, `review-summary`, `review-note`, `review-finding`, `review-none`, `review-coverage`, `review-kept`, `review-open-<ref>`, `review-remove-<ref>`, `templates-draft`, `templates-not-ready`, `templates-saved`, `templates-error`, `template-type`, `layout-<type>-<layout>`, `note-<type>`, `choose-<type>`, `remove-<type>`, `chosen-<type>`, `assignee`, `imported`, `import-issues`, `invitation-link`, `person`, `project`, `grant-state` and `read-only`.
- Treat button names as literal: `Start the interview`, `Continue the interview`, `Next`, `Previous`, `Show what you understand`, `Confirm and approve`, `Edit`, `Skip`, `Hand over`, `Export brand.md`, `Import the file`.
- Read the page through `ariaSnapshot()`, never through CSS or DOM position.
- Run `cleanup.sh` at the end, also after a failure. It keeps the proof artifacts.

## Proof and skip reporting

- Capture the user action and the resulting state, not only the final screen.
- UI proof is an ARIA snapshot and a screenshot per step; every agent response is kept as an `.sse` transcript.
- A mutation is proved by a second view: the state or the book the server returns afterwards.
- Record the feature ID and the entry point with every artifact (`result.json` does).
- Report an unreachable path with the attempted command and the unmet precondition. Never report a skipped entry point as verified through another path.

## Features

- [Accounts](./accounts.md) covers setup of the one administrator, invitations, sign-in with passkeys, passkey management and recovery.
- [Projects](./projects.md) covers projects, collaborators and the administrator's revocable read-only grant.
- [Admin: model keys](./admin-keys.md) covers the per-user model keys, their secrecy and the installation-key switch.
- [Home](./home.md) covers the way into the app from `/`: the identity, the source link and the button to the interview.
- [Marketing page](./marketing.md) covers the page in English, Dutch and French: copy, pictures, language switch, layout and footer.
- [Interview](./interview.md) covers the eleven topics and what each still needs, what a decision rests on, the card, accept, edit, skip, the reason for asking and the draft decisions.
- [Scene](./scene.md) covers the drawing next to the interview: what is open, drafted or approved in it, the three directions, contradictions and going back in time.
- [Brand book](./brand-book.md) covers the book of a project and its exchange as `brand.md`: export, import, the refusal of an invalid file with its lines, the change to another language, and the check of the whole book for contradictions.
- [Context](./context.md) covers what the owner tells Blazonry before the interview (own words, summaries of documents, websites) and the rule that a recommendation rests only on that and on earlier decisions.
- [Approval, presentation and feedback](./presentation.md) covers approving decisions, the rule for changing an approved one, the presentation file, and what readers send back.
- [Export](./export.md) covers the style guide, the tokens, font files with their licence texts, and the branding folder as one zip.
- [Icons](./icons.md) covers the library icon set: measured, checked against the decisions, and its specimens and licence text in the pages and the zip.
- [Own icons](./own-icons.md) covers the brand's own icons: concepts drawn in three directions, one kept per concept, and where they show up.
- [Deployment](./deployment.md) covers the Docker image: health, one volume, the headers, the source link, and that a new container on the same volume is the same installation.
- [Review](./review.md) covers the review of a piece against the book: measured checks, the model's reading, severities, coverage and the kept reports.
- [Web page](./web-page.md) covers the review of a page of a site by its address.
- [Templates](./templates.md) covers the seven templates: a layout and a comment chosen from lo-fi mockups, the HTML, Word and PowerPoint files built from the book, and where it shows up.
- [Logo](./logo.md) covers logo files (uploaded and checked, or drawn as concepts), and where the logo shows up: presentation, guide and zip.
- [Comments](./comments.md) covers what the people of a project say about the brand book, and how the owner takes a proposal over.
- [Delegation](./delegation.md) covers handing a section to a collaborator, who answers only that section.
- [Agent stream](./agent-stream.md) covers `POST /api/projects/<id>/interview`: the AG-UI event stream, the tool-result round trip and the rejection of bad input.

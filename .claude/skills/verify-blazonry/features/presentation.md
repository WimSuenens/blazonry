# Approval, presentation and feedback

The owners approve decisions on the brand book page. The presentation shows the whole book, word for word, as one self-contained HTML file for the people who judge the brand. Readers answer in that file with the branding plugin's own feedback layer; the owner brings their files back and decides.

## Sub-features

- `approve` approves one draft decision (`Approve`) or every draft at once (`Approve all <n> drafts`). Only the owner sees the buttons. The front matter follows: `status: approved` when every section holds a decision and every decision is approved.
- `change-approved` edits or removes an approved decision only with a reason (`Why does it change?`). The decision goes back to draft; when the whole book was approved, `version` rises by one and `- v<n> (<date>): D<k> changed: <reason>` goes under Changes. Format rule of the plugin, `references/format.md`.
- `presentation-page` is `/projects/<id>/presentation`: the presentation in a sandboxed frame, `Download the presentation`, the approval button, and for the owner the feedback section.
- `presentation-file` is `GET /api/projects/<id>/presentation.html` (`?download=1` for the file): eight slides, every decision in its own `<span data-d="D<n>">`, measured contrast for every pair of colours, status chip (draft or approved with version), the plugin's feedback layer, English, Dutch or French by the book's `language`. No external resource, `@media print`, one column below 860 px.
- `feedback-import` takes a reader's downloaded file (`Choose a feedback file`, `Add the file`), refuses a file about another brand or not in the plugin's format, shows per decision the proposals, comments, who agreed or wants it removed, marks what was written on an older text, and lets the owner use a proposal on a draft decision (`Use this text`). An approved decision is changed on the brand book page, with a reason.
- Icons (Heroicons, outline): status of a decision, approve/edit/remove, download and upload, the check mark on a fully answered section, the chevron of "Why do we ask this?".

## How to get to it (user POV)

- Owner: project page, `Presentation`; or the brand book, `Presentation`. Collaborators can open the presentation page and download the file; they never see the approval buttons or the feedback section.
- A reader never signs in: they open the downloaded file, choose `Give feedback`, write, and `Download feedback`.

## Driving it with drive.mjs

Preconditions: a launched instance; the owner exists (`onboarding`, then `projects`).

- `node .claude/skills/verify-blazonry/scripts/drive.mjs "$RUN_ID" presentation`. The journey makes a project, imports a full book (one draft per section) through the page, approves one decision and then the rest (`Status approved, version 1`), edits an approved decision (the save button stays disabled without a reason), checks `Status draft, version 2` and the line under Changes, opens the presentation page, downloads the file, runs the branding plugin's `check-showcase.mjs` on it (reported as a note; `NOT RUN` when the plugin is missing), opens the file from disk, measures sideways scroll at 390 px, writes feedback in it as a reader and downloads that file, brings it back, reads the proposal, uses it on the draft, and finally uploads a file about another brand, which is refused.
- **Proof.** `.verify/artifacts/<run-id>/presentation/1-drafts.png` to `9-text-taken.png` (with `.aria.txt`), the downloaded `presentation.html` and the reader's `feedback.json`.

## Gotchas

- The frame on the page is sandboxed without `allow-same-origin`, so the layer cannot use `localStorage` there; reading and downloading feedback is meant for the downloaded file.
- The presentation has no logo files, no mock-ups and no example sentences yet: slides 6 and 7 show only the decisions and say so. The logo is drawn as the name in the heading font when the book lists a `logo`.
- Fonts are never embedded; the page says so and falls back to a system font of the same kind.
- Members' in-app comments are not built: feedback comes through files only.
- The French labels of the layer are ours (`server/presentation/labels.ts`); English and Dutch come from the plugin through `scripts/sync-review-layer.mjs`. `tests/unit/presentation.test.ts` fails when the copy drifts from an installed plugin.

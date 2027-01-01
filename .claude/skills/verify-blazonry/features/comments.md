# Comments of the people in a project

Everybody in a project can say something about the brand book, on `/brand`. It stays opinion: only the owner decides. The rules are in `server/comments/comments.ts`.

## Sub-features

- `comment-add` (`Comment`, named `Comment on D<n>`) opens a field at the decision: a comment, or another text for the decision (one line, at most 600 characters, starts with the text as it is). `About the brand book as a whole` takes comments only.
- `comment-read` everybody in the project sees everything, with name and day; `(owner)` behind the owner. The administrator with a grant reads and sees no buttons.
- `comment-answer` one level of answers, by the owner and the members.
- `comment-edit` own words, until somebody answers (`edited`). `comment-remove` own words or, for the owner, all; asked once more. With answers under it `This comment was removed.` stays.
- `comment-close` by the owner or the author; closed ones fold (`1 closed comment`) and can be opened again.
- `proposal-take` (`Use this text`, owner only) opens the ordinary edit field with the proposal in it; saving closes the proposal as `Taken over in the brand book.` An approved decision still asks for a reason.
- `comment-earlier` a decision that changed since shows `Written about an earlier text`. A removed decision, or one with another text after an import, moves its comments to `About removed decisions`, for good.

## How to get to it (user POV)

- Owner and collaborator: the brand book of a project, `Comment` under a decision.

## Driving it with drive.mjs

Preconditions: a launched instance; the owner and the administrator exist (`onboarding`, then `projects`).

- `node .claude/skills/verify-blazonry/scripts/drive.mjs "$RUN_ID" comments`. The journey makes a project and a member of its own, and plays both sides.
- **Proof.** `.verify/artifacts/<run-id>/comments/1-writing.png` to `11-phone.png` (with `.aria.txt`).

## Gotchas

- No model reads a comment, and no download holds one: the journey looks for the words in `brand.md`, the presentation and the unpacked zip.
- Nothing says yet that something is new: no count and no dot. The feedback files of readers without an account stay on the presentation page.

# Export: style guide, tokens, fonts and the branding folder

The page `/projects/<id>/export` lists everything Blazonry makes from the brand book, each with its own download, and one zip in the folder layout of the branding plugin. `/projects/<id>/fonts` takes the font files that travel inside those files.

## Sub-features

- `export-list` has a row per file: `brand.md`, `presentation.html`, `style-guide.html`, `brand.tokens.json`, `brand.tokens.css`.
- `guide` is the style guide (`GET /api/projects/<id>/guide.html`, `?download=1` for the file): nine sections (`essence`, `voice`, `logo`, `colour`, `type`, `imagery`, `applications`, `checklist`, `governance`), a sidebar, swatches with a copy button, the contrast of every pair, one checklist question per decision. It exists only for an approved book: a draft book gets 409 and the page says which decisions are still drafts (`guide-needs-approval`).
- `tokens` is `brand.tokens.json` (the Design Tokens format, identical to the plugin's) and `brand.tokens.css` (custom properties).
- `fonts` takes a font file (`Font file for <family>`: .ttf, .otf or .woff2, at most 4 MB, recognised by its first bytes) and its licence text (`Licence text of <family>`) for each font with an open licence. With both, the font is embedded as base64 woff2 in the presentation and the style guide, and the book names it as `file: assets/fonts/<family>.<ext>`. Without the licence text it is not embedded and the page says so. A licensed font never takes a file.
- `bundle` is `GET /api/projects/<id>/bundle.zip` (`Download the branding folder`): `branding/brand.md`, `presentation.html`, `style-guide.html` (approved books), `brand.tokens.json`, `brand.tokens.css`, `assets/fonts/<file>` with `LICENSE-<family>.txt`. What is missing is named in `README.txt`.

## How to get to it (user POV)

- Owner: `Use` in the route opens the files; the font files are under `Draw`, `Font files`. Collaborators can open and download; only the owner adds or removes font files.

## Driving it with drive.mjs

Preconditions: a launched instance; the owner exists (`onboarding`, then `projects`).

- `node .claude/skills/verify-blazonry/scripts/drive.mjs "$RUN_ID" export`. The journey makes a project, imports a full book (draft), sees that the guide is refused and why, approves every draft, adds the Fraunces font file (not embedded: licence text missing), adds its licence text (embedded), opens the export page with the guide in its frame, downloads the guide (judged by the plugin's `check-showcase.mjs --guide`, reported as a note, `NOT RUN` without the plugin), the tokens and the zip (names checked), and opens the guide file from disk at 1280 and 390 px (no sideways scroll).
- **Proof.** `.verify/artifacts/<run-id>/export/1-draft-export.png` to `5-guide-390.png` (with `.aria.txt`), `style-guide.html` and `branding.zip`.

## Gotchas

- Wrapping a large font to woff2 takes a few seconds on upload, once; pages and the zip then reuse it.
- A font file is never subset. A large one is reported on the fonts page.
- The guide has no logo drawings, example sentences or templates yet: it says so in its own words. The logo is drawn as the name in the heading font when the book lists a `logo`.
- The licence text is the owner's: Blazonry writes none and embeds nothing without it.
- Sandboxed frames: the guide's copy button works in the downloaded file; in the frame the clipboard may be blocked.

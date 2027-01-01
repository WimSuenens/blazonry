# Logo: files, concepts and where they show

The page `/projects/<id>/logo` holds the logo of a project: up to three files (`primary`, `mono`, `icon`) and the concepts a model drew and the owner has not chosen yet. The book follows the files: `logo:` lists them under `assets/logo-<variant>.svg` and `logo_status` is `concept` when any file was drawn, `final` when every file is the owner's own.

## Sub-features

- `upload` takes an SVG per variant (`Choose a file`, named `SVG file for the <variant>`). The answer stands beside the button. It is refused with every reason, in the language of the page (`app/utils/error-patterns.ts`), when it breaks a rule: a colour outside the palette, a `<style>`, `<image>`, `<use>` or `<a>`, a script or handler, an external resource, a `<text>` without `textLength`, no `viewBox` or `role="img"` with a name, more than 100 KB, more than one colour in `mono`. The rules are the plugin's `check-logo` (a TypeScript port with a parity test) and four of ours. A file without `xmlns` is accepted and given one, because it passes the plugin's check and is blank as an image otherwise.
- `draw` (`Draw three concepts`, owner only, rate limited) asks the model for three concepts, numbered 1 to 3. When the book holds a decision about the sign (`logo.sign`, else the first Logo decision), all three follow it: three ideas for that one kind. Without one they are a wordmark, a monogram and a symbol with the name. They are drawn from the decisions of the book, the palette and the heading font. A concept that fails the checks gets one repair round; what still fails is dropped and named on the page. With no model set, Blazonry draws its own three concepts, which pass the same checks.
- `ground` shows files and concepts on the background colour of the palette. A sheet in that colour behind a whole drawing is taken out when the model draws one.
- `use` (`Use as primary logo`) keeps a concept as the primary file, status `concept`.
- `show` is where the logo appears: presentation slide 1 and guide section Logo (inline `<svg class="logo">` with `data-logo-status`, plus a concept chip), and `branding/assets/logo-<variant>.svg` in the zip. A drawn logo adds a line to `README.txt` (a designer should finish it, no trademark or domain check done). Without a file the pages show the name in the heading font, as before.
- Files are served by `GET /api/projects/<id>/logo/<logo|logo-concept>/<ref>.svg` with a policy that allows nothing (`default-src 'none'; sandbox`) and `nosniff`.

## How to get to it (user POV)

- Owner: `Draw` in the route, then `Logo`. Collaborators see the files, not the buttons.

## Driving it with drive.mjs

Preconditions: a launched instance; the owner exists (`onboarding`, then `projects`).

- `node .claude/skills/verify-blazonry/scripts/drive.mjs "$RUN_ID" logo`. The journey makes a project with a full book, clicks the button and uploads a file that breaks two rules (refused, both named), uploads a good one without `xmlns` (it renders), draws concepts (exactly 3 on the scripted instance, at least 1 on a `VERIFY_MODEL` instance), uses one, checks the book (`logo_status: concept`, the `logo:` list), the presentation (inline logo, accepted by the plugin's `check-showcase.mjs`), the zip, opens the presentation file from disk, and removes the logo (the list goes).
- **Proof.** `.verify/artifacts/<run-id>/logo/1-no-logo.png` to `6-presentation-logo.png` (with `.aria.txt`) and `presentation.html`.

## Gotchas

- The program names the kind only when the decision names exactly one and rules nothing out; otherwise the model reads the decision. Whether a drawing really follows it is for the owner to judge.
- Concepts and files are shown as `<img>`: an SVG in an image cannot load a font, so a wordmark shows a system font on the logo page. Inline in the presentation and the guide it uses the embedded font.
- Passing the checks says nothing about meaning. A spike with claude-haiku-5-5 passed 15 of 15 first time, but a drawing can still be dull or wrong; the owner judges.
- The model call takes 10 to 40 seconds. The button shows it.
- `mono` is checked for one colour; `icon` only against the palette.

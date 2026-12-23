# Templates: layouts with lo-fi mockups

The page `/projects/<id>/templates` (from `Export`, then `Choose the templates`) offers four templates: a square social post, a one-pager, an email signature and slides. Each has two or three fixed layouts, shown as grey lo-fi mockups. The owner chooses a layout and adds a comment; the app builds the HTML file from the brand book.

## Sub-features

- `choose` (`Use this layout`, owner only) keeps one layout per type with a comment (`note-<type>`, up to 500 characters). The comment goes into `templates.md` for whoever finishes the template; the layout does not change by itself, and the page says so.
- `build` is the file `<type>-v<version>[-draft].html`, made from the book as it is now (`-draft` until the book is approved). It uses only the palette colours and the brand fonts (first in every `font-family`), is labelled "example" and holds the Core message as its headline. The email signature is a table with inline styles, no SVG and no web font; the logo is not embedded, the page says to add it in the email program. A primary logo, when there is one, is inline in the other three.
- `mockup` (`/templates/mockup/<type>/<layout>-<section>.svg`) is drawn from the same blocks as the template, with labels in the language of the book, served as an image under a restrictive CSP.
- `show` is where the templates appear: the guide's Applications section links each one (`templates/<file>`), the zip holds `templates/<file>.html`, `templates/templates.md` (the record: For/Format/Size/Mockup/Brand version/Notes and a block table per section) and `templates/mockups/<type>-<layout>-<section>.svg`.
- `remove` takes a type out again.

## Driving it with drive.mjs

Preconditions: a launched instance; the owner exists (`onboarding`, then `projects`).

- `node .claude/skills/verify-blazonry/scripts/drive.mjs "$RUN_ID" templates`. The journey imports a full book, approves it, opens the page from the export page, checks that every mockup renders, chooses a layout and a comment for all four types, fetches the four files (labelled example, nothing loaded or run), runs the plugin's `check-palette.mjs` on each and `check-showcase.mjs --guide` on the guide with the files in a folder, checks the zip, opens each template as a reader would, and removes one.
- **Proof.** `.verify/artifacts/<run-id>/templates/1-mockups.png`, `2-chosen.png`, `3-<type>.png` (with `.aria.txt`) and the four template files.

## Gotchas

- The templates are examples, not finished designs: no pptx or docx, no photo (a labelled placeholder), no print marks. A designer finishes them.
- Built on demand: a new brand version renames the file and the old link answers 404 until the page is opened again.
- The text colour on a filled box is the palette colour with the higher contrast; the signature uses the primary colour only where it reaches 4.5:1 on white.

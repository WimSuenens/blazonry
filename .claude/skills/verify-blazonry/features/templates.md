# Templates: layouts with lo-fi mockups

The page `/projects/<id>/templates` (`Use` in the route, then `Templates`) offers seven templates: a square social post, a one-pager, a letterhead, a quote, a report, an email signature and slides. Each has two or three fixed layouts, shown as grey lo-fi mockups. The owner chooses a layout and adds a comment; the app builds the HTML file from the brand book, and for the letterhead, the quote, the report and the slides also Word and PowerPoint files.

## Sub-features

- `choose` (`Use this layout`, owner only) keeps one layout per type with a comment (`note-<type>`, up to 500 characters). The comment goes into `templates.md` for whoever finishes the template; the layout does not change by itself, and the page says so.
- `build` is the file `<type>-v<version>[-draft].html`, made from the book as it is now (`-draft` until the book is approved). It uses only the palette colours and the brand fonts (first in every `font-family`), is labelled "example" and holds the Core message as its headline. The email signature is a table with inline styles, no SVG and no web font; the logo is in it as a PNG, with the name as its text, or the name in letters while there is no image. A primary logo, when there is one, is inline in the others.
- `office` (`office-letter`, `office-quote`, `office-report`, `office-slide`) are the Word and PowerPoint files, each as a document and as a template (`.docx`/`.dotx`, `.pptx`/`.potx`). `server/templates/{ooxml,pptx,docx}.ts` write them by hand from the same blocks, without a package: a theme with the colours and fonts, real slide layouts with placeholders, styles, a first page and a next page.
- `logo image`: Office does not draw the letters of an SVG in the brand font, so the owner's browser makes a PNG when the owner opens the templates or export page (`app/utils/logo-image.ts`, `/templates/mark`). It counts for that logo and font only. Without it, and on a colour field, the name stands there in letters; `without-logo` and the README of the zip say so.
- `fonts.zip` (`fonts-<type>`) holds the open fonts to install, with their licence: the owner's file, or else a regular and a bold from Fontsource. The bold is renamed, because it calls itself Regular, and left out when the licence reserves the name.
- `mockup` (`/templates/mockup/<type>/<layout>-<section>.svg`) is drawn from the same blocks as the template, with labels in the language of the book, served as an image under a restrictive CSP.
- `show` is where the templates appear: the guide's Applications section links each one (`templates/<file>`), the zip holds `templates/<file>.html`, `templates/templates.md` (the record: For/Format/Size/Mockup/Brand version/Notes and a block table per section) and `templates/mockups/<type>-<layout>-<section>.svg`.
- `remove` takes a type out again.

## Driving it with drive.mjs

Preconditions: a launched instance; the owner exists (`onboarding`, then `projects`).

- `node .claude/skills/verify-blazonry/scripts/drive.mjs "$RUN_ID" templates`. The journey imports a full book, approves it, opens the page from the export page, checks that every mockup renders, adds a logo with letters, chooses a layout and a comment for all seven types, fetches the seven HTML files (labelled example, nothing loaded or run), runs the plugin's `check-palette.mjs` on each and `check-showcase.mjs --guide` on the guide with the files in a folder, downloads the eight Office files by their links, loads the fonts to install, checks the zip, opens each template as a reader would, and removes one.
- **Proof.** `.verify/artifacts/<run-id>/templates/1-mockups.png`, `2-chosen.png`, `3-<type>.png` (with `.aria.txt`) the template files, and `logo.png` as it stands in the Word file: look at its letters.

## Gotchas

- The templates are examples, not finished designs: no photo (a labelled placeholder), no print marks. A designer finishes them.
- Nothing here opens the files in Word or PowerPoint. After a change to them, somebody opens them once in Word, PowerPoint, Pages and Keynote: Pages once moved the logo because the header held a table. `qlmanage -t -s 1400 -o <folder> <file>` on a Mac shows the first page, without the place of the footer.
- Built on demand: a new brand version renames the file and the old link answers 404 until the page is opened again.
- The text colour on a filled box is the palette colour with the higher contrast; the signature uses the primary colour only where it reaches 4.5:1 on white.
- A headline or quote shows the core line itself: a label such as `Core line:` and the quotation marks stay in the book (`lineOf`). The review looks for that same line in a piece.

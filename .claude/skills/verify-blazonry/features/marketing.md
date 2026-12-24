# Marketing page

The public page of Blazonry in English (`/`), Dutch (`/nl`) and French (`/fr`): a playable demo on an example brand, how it works, three pictures of the app's own components in demo mode, the files it delivers, the brand knowledge behind it, and the open-source footer.

## Sub-features

- `marketing-copy` shows, per language, the lead, the section titles and the list of files exactly as the locale file (`i18n/locales/<locale>.json`) says.
- `marketing-demo` lets the visitor decide the last three parts of Spokes, a shop that does not exist: core line, palette, typefaces, three fixed options each. The files around the shield follow each choice. "Approve decisions" fills the shield and shows three more files, then "Install Blazonry", "Copy a message for your developer" and "Start again". It runs in the browser only.
- `marketing-setting` shows this page only with `NUXT_PUBLIC_MARKETING=true`. Without it `/` leads to `/setup` (no administrator yet), `/login` or the person's own start.
- `marketing-pictures` shows three pictures per language (question card, decisions, palette), each loaded and described by its caption. They are made by `pnpm screenshots` from the demo routes `/demo/<name>` and committed in `public/screens/`.
- `marketing-language-switch` changes language from the header links `English`, `Nederlands` and `Français`, and keeps the page's `<html lang>` in step.
- `marketing-layout` has no horizontal scroll at 1280 and 390 px.
- `marketing-footer` carries the licence line and the link to the source (the AGPL-3.0 asks hosted copies to offer it).

## How to get to it (user POV)

- Open `/`, `/nl` or `/fr` in a browser, or use the language links in the header.

## Driving it with drive.mjs

Preconditions:

- A launched instance; `doctor.sh` passes (it also requests `/`, `/nl` and `/fr`).
- The build is newer than `public/screens/` and `i18n/`: `launch.sh` builds first.

- **Run.** `node .claude/skills/verify-blazonry/scripts/drive.mjs "$RUN_ID" marketing-locales`. For each language it opens the page, compares what is on screen with the locale file, checks the three pictures, the footer and the overflow at both widths, then switches language by the header links (en to nl to fr and back) and fails on any browser console error.
- **Demo.** `drive.mjs "$RUN_ID" hero-demo` plays the demo in English (1280 px), Dutch (1440 px) and French (390 px), reads the copied message back and fails when the demo calls the API.
- **Setting off.** `VERIFY_MARKETING=false launch.sh --no-build`, then `onboarding` and `front-door` on that instance.
- **Proof.** `.verify/artifacts/<run-id>/marketing-locales/<locale>-desktop.png` and `<locale>-mobile.png` (with `.aria.txt`) for the three languages, and `switched-back.png`.

## Gotchas

- The journey reads its expected text from the locale files, so it proves the page shows them; it cannot prove the Dutch and French are good. A native speaker has not read them.
- The hero title "Say it once. Precisely." stays English in every language: the core line is brand text (D16) and no translation is decided.
- The picture files are committed. After changing a demo component, `i18n` demo text or the tokens, run `pnpm screenshots` and then build again, or the page shows old pictures.
- The example's typefaces are those a computer has, so the demo looks different per system.
- Light theme only; dark mode needs its own brand decisions.

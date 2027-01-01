# Marketing page

The public page of Blazonry in English (`/`), Dutch (`/nl`) and French (`/fr`): a playable demo on three example brands, how it works, three pictures of the app's own components in demo mode, the files it delivers, the brand knowledge behind it, and the open-source footer.

## Sub-features

- `marketing-copy` shows, per language, the lead, the section titles and the list of files exactly as the locale file (`i18n/locales/<locale>.json`) says.
- `marketing-demo` lets the visitor decide the last three parts of an example brand: core line, palette, typefaces, three fixed options each. The files around the shield follow each choice. "Approve decisions" fills the shield and shows three more files. It runs in the browser only.
- `marketing-slow-line` before the script runs, the brands and the options are disabled; after a second the loading shield stands under the options. The demo routes `/demo/<name>` are left out: nothing links to them and their buttons do nothing on purpose.
- `marketing-brands` offers three brands that do not exist: Spokes (bike repair), Nightjar (a campsite, on Sable: its core line is a constellation) and Carry One (a bookkeeper: an abacus counts the decided parts). A visit starts with a random one; `/?brand=nightjar` fixes it, and the address follows a switch. Each keeps its choices until a reload, also in another language.
- `marketing-together` shows the three full shields and an empty one, "The fourth is yours.", some seconds after the last brand is approved.
- `marketing-outcome` shows the approved example brand in the first four sections: its full shield, the palette question with the visitor's answer, D34 to D36, the measured palette, in its colours and typefaces, and offers its CSS variables as a file. A brand that is not approved, or "Start again", brings the page's own examples back. With the three shields together the last approved brand stays.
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
- **Demo.** `drive.mjs "$RUN_ID" hero-demo` plays all three brands in English (1280 px), Dutch (1440 px) and French (390 px), checks the random start over 24 visits, the address, the copied message and that only the typefaces of the open brand load, checks the four sections and the CSS file for each approved brand, and fails when the demo calls the API or another host, or when the button or the files end below 800 px on a wide screen. It takes about a minute.
- **Setting off.** `VERIFY_MARKETING=false launch.sh --no-build`, then `onboarding` and `front-door` on that instance.
- **Proof.** `.verify/artifacts/<run-id>/marketing-locales/<locale>-desktop.png` and `<locale>-mobile.png` (with `.aria.txt`) for the three languages, and `switched-back.png`.

## Gotchas

- The journey reads its expected text from the locale files, so it proves the page shows them; it cannot prove the Dutch and French are good. A native speaker has not read them.
- The hero title "Say it once. Precisely." stays English in every language: the core line is brand text (D16) and no translation is decided.
- The picture files are committed. After changing a demo component, `i18n` demo text or the tokens, run `pnpm screenshots` and then build again, or the page shows old pictures.
- The first brand is random: a test that expects one opens `/?brand=<slug>`.
- Light theme only; dark mode needs its own brand decisions.

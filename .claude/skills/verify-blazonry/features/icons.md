# Icons: the library set

The page `/projects/<id>/icons` (from `Export`, then `Choose the icon set`) offers three open outline sets: Heroicons, Lucide and Tabler. Each is measured before it can be chosen. Phosphor and Material Symbols are not offered: they are filled shapes, and a stroke width cannot describe them.

## Sub-features

- `measure` (`Measure <set>`, owner only, rate limited) reads the set from the installed package (Heroicons), else from jsDelivr (`@iconify-json/<prefix>/icons.json`; only the set's name leaves the machine, and the page says so). It reports the stroke most icons use on a 24 px grid, the licence and whether it is open. With no network, or with `BLAZONRY_NO_LOOKUPS=true`, it says `Not measured: <why>`. Only the three offered prefixes are ever read.
- `verdict` compares the measured stroke with the one the Imagery decisions name (a number of px next to the word stroke, in English, Dutch or French). It fits, or it does not: then the page shows both numbers and two ways out, another set or `Change the decision` (the brand page, where the change rule applies). A set with a licence that is not open, or drawn with filled shapes, is refused.
- `use` (`Use <set>`) writes the `icons` item of the book (`set`, `source`, `licence: open`, `size`, `stroke` as measured), keeps the specimens (8 icons) and copies the set's licence text from jsDelivr. Without the licence text no icon is copied: the pages name the set, and the page says so. `Remove the set` takes it all out again.
- `show` is where the set appears: eight inline icons with `data-icon-set` and the line `Icons: <set>, <spdx>, <source>` in the presentation (slide 5) and the guide (Imagery), and `branding/assets/icons/LICENSE-<set>.txt` in the zip. A licensed set is named and never copied.

## Driving it with drive.mjs

Preconditions: a launched instance; the owner exists (`onboarding`, then `projects`). The Lucide part needs the network.

- `node .claude/skills/verify-blazonry/scripts/drive.mjs "$RUN_ID" icons`. The journey imports a full book whose Imagery decision says 2 px, approves it, measures Heroicons (1.5 px: refused, both numbers, a link to change the decision), measures Lucide (2 px: fits), uses it, checks the book, the guide (Lucide specimens, credit line), the zip (the licence file) and the plugin's `check-showcase.mjs` on both pages with the licence file beside them, then removes the set. Offline it stops after `Not measured` and notes that the rest did not run.
- **Proof.** `.verify/artifacts/<run-id>/icons/1-mismatch.png` to `4-guide-icons.png` (with `.aria.txt`) and `style-guide.html`.

## Gotchas

- The e2e server runs with `BLAZONRY_NO_LOOKUPS=true`: it measures Heroicons and refuses to call out, so a chosen set has no specimens there.
- Choosing a set calls jsDelivr for the licence text, even for the installed Heroicons, because the package holds no licence file.
- Icons only this brand has (drawn by the model) are a later step; an own set (`source: custom`) in the book is kept untouched.

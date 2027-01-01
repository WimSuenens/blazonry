# Review of a web page by its address

`/projects/<id>/review`, then `A web page`: the owner gives the address of one page of their own site. The server reads the page and its style sheets and answers every decision, as for any other [piece](./review.md). No browser and no script runs.

## Sub-features

- `page-read` the page through the guard of `server/context/fetch-page.ts`, its style sheets (at most 60, 1 MB each, with what they `@import`) through the same guard, 20 seconds in all. Redirects are followed.
- `page-text` (`server/review/html.ts`) what a visitor reads, the title and the description, with the main part first. Hidden elements and a recognisable cookie notice are left out. Fewer than 20 words stops before the model: a page that JavaScript builds cannot be read.
- `page-colours` (`server/review/styles.ts`, `colour.ts`) only the rules whose elements, classes and ids are on the page, with variables filled in and `rgb()`, `hsl()`, `lab()` and `oklch()` worked out. Each colour outside the palette is a swatch beside the nearest palette colour, the most used first. With a style sheet missing or a colour in another notation, `pass` becomes `not testable`.
- `page-core` the core line is asked for on a home page only, and not when the page is in another language than the book. The report then says so.
- `page-kept` the report, the address without the part after `?`, and the date. Nothing of the page.
- `page-again` (`Review again`) reads the address of a report once more. When a part after `?` was left out, the person completes the address first.

## Driving it with drive.mjs

Preconditions: an instance that may read localhost: `VERIFY_ALLOW_PRIVATE=true launch.sh`, then `onboarding`.

- `node .claude/skills/verify-blazonry/scripts/drive.mjs "$RUN_ID" web-page`. The journey runs a small site of its own with known faults: a theme preset, a cookie notice and a class that nobody uses must not be found. It also holds the 148 colour names next to the browser's.
- On an instance with the default guard, the `review` journey checks that an address inside the network is refused.
- **Proof.** `.verify/artifacts/<run-id>/web-page/1-address.png` to `8-phone.png` (with `.aria.txt`).

## Gotchas

- How well a real model judges a page: `EVAL_MODEL=<provider/model> pnpm vitest run tests/unit/web-page-model.test.ts` with the provider key in the environment (three made-up pages, one call each; skipped otherwise). Read `.verify/artifacts/web-pages.txt` afterwards.
- Which rule wins on an element, and how large a colour is on screen, only a browser knows. The report says that the colours are close, not exact. Contrast, shares, images and the logo on the page stay not testable.
- `robots.txt` is not read: a person asks for one page. The request names Blazonry, and a page behind a login is not reached.
- The `lang` of many sites is wrong. The report says which language the page claims, so the owner can see it.

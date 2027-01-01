# Third-party notices

Blazonry is licensed under AGPL-3.0 (see `LICENSE`). It uses the following material under its own licence.

## Heroicons

The icons that Nuxt UI draws in the app (the check mark, the loading arrows, and the others mapped in `app/app.config.ts`) come from Heroicons, outline style, 24 px grid, 1.5 px stroke (`branding/brand.md`, `icons`). Source: https://github.com/tailwindlabs/heroicons. Licence: MIT.

```
MIT License

Copyright (c) Tailwind Labs, Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

The fonts (Fraunces, Inter) are open licences kept with their files under `branding/assets/fonts/`.

The example brands on the marketing page use fifteen more typefaces, each under the SIL Open Font License 1.1: Zilla Slab, Figtree, Jost, Source Serif 4, Fredoka, Work Sans, Gloock, Karla, Syne, Grenze Gotisch, IBM Plex Mono, IBM Plex Sans, Bodoni Moda, Libre Franklin and Alfa Slab One. The files come from Fontsource (Latin characters, one weight each) and stand with their licence texts in `app/assets/fonts/examples/`.

## unpdf and PDF.js

The text of a PDF that somebody adds as context is read in the browser with `unpdf`, which holds a build of Mozilla's PDF.js. Sources: https://github.com/unjs/unpdf and https://github.com/mozilla/pdf.js. Licences: MIT, copyright (c) 2023-PRESENT Johann Schopplich, and Apache License 2.0, copyright Mozilla Foundation. The texts are in `licences/`.

# Home

The home page names the app, gives its line, and links to the interview spike, the only working feature so far.

## Sub-features

- `home-identity` shows the name "Blazonry" and the line "Say it once. Precisely."
- `home-to-spike` opens the interview spike from the link.

## How to get to it (user POV)

- Open `/` in a browser.

## Driving it with drive.mjs

Preconditions:

- A launched instance; `doctor.sh` passes.

- **Open home.** `node .claude/skills/verify-blazonry/scripts/drive.mjs "$RUN_ID" home`. The heading `Blazonry` is visible.
- **Follow the link.** The journey clicks the link `Interview spike`. The heading `Interview spike` appears and the path is `/spike`.
- **Proof.** `.verify/artifacts/<run-id>/home/home.png` and `spike-opened.png`, with their `.aria.txt`.

## Gotchas

- This page is a placeholder until the marketing page exists (slice 3). When it changes, rewrite this file and the `home` journey together.

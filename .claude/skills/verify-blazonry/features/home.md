# Home

The home page is the English marketing page (see [marketing](./marketing.md) for every language and section). This feature covers the way in: the identity at the top, the footer's source link and the link into the interview spike, the only working app feature so far.

## Sub-features

- `home-identity` shows the heading "Say it once. Precisely.", the logo in the header and the source link in the footer.
- `home-to-spike` opens the interview spike from the header button `Try the interview`.

## How to get to it (user POV)

- Open `/` in a browser.

## Driving it with drive.mjs

Preconditions:

- A launched instance; `doctor.sh` passes.

- **Open home.** `node .claude/skills/verify-blazonry/scripts/drive.mjs "$RUN_ID" home`. The level-1 heading `Say it once. Precisely.` is visible, `<html lang>` is `en`, the header holds the logo, and the footer link `Source code` points at the public repository.
- **Follow the button.** The journey clicks `Try the interview` in the header. The heading `Interview spike` appears and the path is `/spike`.
- **Proof.** `.verify/artifacts/<run-id>/home/home.png` and `spike-opened.png`, with their `.aria.txt`.

## Gotchas

- The header button leads to the spike until the real interview exists (slice 5). When it changes, rewrite this file and the `home` journey together.

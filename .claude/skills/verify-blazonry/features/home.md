# Home

The home page is the English marketing page (see [marketing](./marketing.md) for every language and section). This feature covers the way in: the identity at the top, the footer's source link and the link into the interview spike, the only working app feature so far.

## Sub-features

- `home-identity` shows the heading "Say it once. Precisely.", the logo in the header and the source link in the footer.
- `home-signin-header` shows `Sign in` in the header to a visitor.
- `home-to-spike` sends a visitor who presses the header button `Try the interview` to sign in, and remembers the interview (`/login?next=/spike`). A signed-in owner reaches the spike: see [interview](./interview.md).

## How to get to it (user POV)

- Open `/` in a browser.

## Driving it with drive.mjs

Preconditions:

- A launched instance; `doctor.sh` passes.
- The instance has an administrator: run `onboarding` first. Before that every page except the marketing and `/setup` sends a visitor to `/setup`.

- **Open home.** `node .claude/skills/verify-blazonry/scripts/drive.mjs "$RUN_ID" home`. The level-1 heading `Say it once. Precisely.` is visible, `<html lang>` is `en`, the header holds the logo, and the footer link `Source code` points at the public repository.
- **Follow the button.** The journey clicks `Try the interview` in the header as a visitor. The heading `Sign in` appears, the path is `/login` and the query `next` is `/spike`.
- **Proof.** `.verify/artifacts/<run-id>/home/home.png` and `sign-in-asked.png`, with their `.aria.txt`.

## Gotchas

- The header button leads to the spike until the real interview exists (slice 5). When it changes, rewrite this file and the `home` journey together.
- The marketing pages are prerendered. They carry no session: the browser asks `/api/session` itself. A build that baked the session in once sent every visitor to `/setup` on the first click.

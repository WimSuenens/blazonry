# Home

The home page is the English marketing page (see [marketing](./marketing.md) for every language and section). This feature covers the way in: the identity at the top, the footer's source link and the way to sign in. It shows only with `NUXT_PUBLIC_MARKETING=true`, which `launch.sh` sets.

## Sub-features

- `home-identity` shows the heading "Say it once. Precisely.", the logo in the header and the source link in the footer.
- `home-signin-header` shows `Sign in` in the header to a visitor.
- `home-install` links `Install Blazonry` in the header to the install part of the README.

## How to get to it (user POV)

- Open `/` in a browser.

## Driving it with drive.mjs

Preconditions:

- A launched instance; `doctor.sh` passes.
- The instance has an administrator: run `onboarding` first. Before that every page except the marketing and `/setup` sends a visitor to `/setup`.

- **Open home.** `node .claude/skills/verify-blazonry/scripts/drive.mjs "$RUN_ID" home`. The level-1 heading `Say it once. Precisely.` is visible, `<html lang>` is `en`, the header holds the logo, and the footer link `Source code` points at the public repository.
- **Follow the link.** The journey clicks `Sign in` in the header as a visitor. The heading `Sign in` appears and the path is `/login`.
- **Proof.** `.verify/artifacts/<run-id>/home/home.png` and `sign-in-asked.png`, with their `.aria.txt`.

## Gotchas

- The marketing pages are rendered per request, not at build time: the setting is read when the server starts, and a signed-in owner sees their own links in the header.

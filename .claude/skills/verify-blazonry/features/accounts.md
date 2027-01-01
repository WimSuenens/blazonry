# Accounts

Everyone signs in with a passkey. A new installation has no administrator: the first visitor sets it up with a setup token. Everyone else joins by a one-time link from the person who invites them. A person who lost every passkey gets a recovery link from the administrator.

## Sub-features

- `setup-admin` a visitor to an installation with no administrator is sent to `/setup`; a wrong setup token is refused; the right one creates the one administrator with a passkey and signs in.
- `setup-closed` a second administrator is refused (HTTP 409), whatever the token.
- `invite-owner` the administrator makes a link for an email address; the invited person joins with a name and a passkey, as owner.
- `invite-arrives` a person who joins with one project lands in its workshop, at the next step if there is one; without a project, on the list.
- `invite-once` the link works once; afterwards it says it is not valid any more.
- `sign-in-out` signing out ends the session; signing in again needs the passkey; a device without the passkey is refused, in a plain sentence and not in the browser's own words.
- `slow-line` before the script runs, the button on `/login` and the form on `/setup` are disabled; after a second `still-loading` says that the page is not ready, under a small shield that fills and empties (still with reduced motion). The invitation page shows the same line until its form is there.
- `passkeys` the owner adds a passkey on a second device and removes it; the last passkey cannot be removed.
- `recovery` the administrator makes a recovery link for someone; a new device creates a new passkey from it and is signed in; the link works once. The link shows under the person it is for, and `Copy` says that it copied.

## How to get to it (user POV)

- Setting up, an invitation and signing in share one layout (`door`): the shield is empty on a new installation, hatched for an invitation, full for signing in.
- Open any app page: `/setup` on a new installation, `/login` otherwise. The invitation and recovery links are `/invite/<token>`. Passkeys are on `/account`, recovery links on `/admin`.

## Driving it with drive.mjs

Preconditions:

- A freshly launched instance (`launch.sh`): `onboarding` needs one with no administrator. `doctor.sh` passes.
- Each journey opens its own Chromium with a virtual passkey device (Chrome DevTools `WebAuthn`). The passkeys of each person are kept in `.verify/runs/<run-id>/people.json` between journeys, with their counters, so a later journey signs in as the same person.
- The instance URL uses `localhost`: a passkey needs a domain name.

- **Onboarding.** `node .claude/skills/verify-blazonry/scripts/drive.mjs "$RUN_ID" onboarding`. Covers `setup-admin`, `setup-closed`, `invite-owner`, `invite-once`, `sign-in-out`. Run it first: the other journeys sign in as the people it makes.
- **Account.** `... "$RUN_ID" account`. Covers `passkeys` and `recovery`.
- **Proof.** `.verify/artifacts/<run-id>/onboarding/1-setup-asked.png` to `8-unknown-device-refused.png`; `.verify/artifacts/<run-id>/account/1-passkey-added.png` to `4-recovered.png`; each with `.aria.txt`.

## Gotchas

- A passkey made twice on one device is refused by the browser, so a second passkey is made on a second virtual device that carries the owner's session.
- A passkey whose counter goes back is refused by the server. Every device that held someone's passkeys hands them back to `people.json` when its journey ends; a script that signs in outside `drive.mjs` makes the saved ones stale.
- Sign-in is limited to 60 a minute per address. A long run on one address can meet it: wait a minute.
- Email addresses carry a per-run stamp, so a re-run on the same instance never meets an old account, but `onboarding` itself runs once per instance.

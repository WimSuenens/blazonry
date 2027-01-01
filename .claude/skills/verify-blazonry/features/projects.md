# Projects

An owner makes projects and invites collaborators into them. The administrator sees a project only while its owner allows it, read only.

## Sub-features

- `project-create` an owner makes a project and lands on its page.
- `project-slow-line` before the script runs, everything on a signed-in page that can be pressed or filled is disabled, `Sign out` too; after a second `still-loading` says that the page is not ready. A project page is empty until then and shows the same line.
- `project-collaborator` the owner makes an invitation link for a project; the invited person joins as collaborator and sees that project in the list; a collaborator sees no administration and may not invite.
- `project-admin-blind` the administrator's list has no project and the project answers HTTP 404 to them. The empty list says an owner makes projects, and links to `Invite an owner` on the administration page (`projects-invite-owner`).
- `project-admin-grant` after the owner allows it, the administrator sees the project, marked read only, with no buttons to change it, and a change is refused (HTTP 403).
- `project-admin-revoke` after the owner withdraws it, the project answers HTTP 404 again at once.

## How to get to it (user POV)

- Sign in and open `/projects`; a project is `/projects/<id>`.

## Driving it with drive.mjs

Preconditions:

- `onboarding` ran on this instance: the administrator and the owner have passkeys.

- **Run.** `node .claude/skills/verify-blazonry/scripts/drive.mjs "$RUN_ID" projects`. Run it once per instance: it makes the project `Bike shop` and the collaborator.
- **Proof.** `.verify/artifacts/<run-id>/projects/0-still-loading.png` to `7-grant-withdrawn.png`, each with `.aria.txt`. The 404 and 403 answers are asserted on the HTTP route with the signed-in session of the person concerned.

## Gotchas

- An outsider and a project that does not exist look the same on purpose: both are 404. The administrator holding a read grant who tries to change something gets 403, because the project is known to them.

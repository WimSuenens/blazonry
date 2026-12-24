# Admin: model keys

The administrator sets a model key per user. A saved key is stored encrypted, bound to its user, and never sent to a browser. The key of the installation serves users without their own, unless the administrator switches that off.

## Sub-features

- `key-set` the administrator opens `Add a model key` (later `Change the model key`) at a person and saves a key; the page then says `Model key set` and the field is empty again, also after a reload.
- `key-secret` the key is in no response the server sent during the journey (the user list, the session, the page itself), and not in clear text in `blazonry.db` or its write-ahead log; `secret.key` is mode 600.
- `key-closed` an owner gets HTTP 403 on the admin routes, including setting a key.
- `fallback-toggle` the switch `Fall back to the installation key` starts on, and turning it off and on is stored.

## How to get to it (user POV)

- Sign in as the administrator and open `/admin`.

## Driving it with drive.mjs

Preconditions:

- `onboarding` ran on this instance.

- **Run.** `node .claude/skills/verify-blazonry/scripts/drive.mjs "$RUN_ID" key-slots`.
- **Proof.** `.verify/artifacts/<run-id>/key-slots/1-key-typed.png`, `2-key-saved.png`, `3-fallback-off.png` (with `.aria.txt`) and `at-rest.txt`, which names the files that were searched.

## Gotchas

- Not proved here: a real model run that uses a key from a user's slot. The scripted model takes no key, so what is proved is storage and secrecy, not use. Use needs a provider key and is a separate, named proof.
- Not proved here: the refusal (HTTP 403, `No model key is set for you`) when the fallback is off, no slot exists and a real model is configured, for the same reason.

# Deployment: the Docker image

The image (`Dockerfile`, `compose.yaml`) runs the built server as an unprivileged user with one volume, `/data`, for the database and the secret. `GET /api/health` answers `{"ok":true}` when the database answers; the image's health check uses it. Every response carries `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` and `Permissions-Policy`. The footer links to the source, which a modified copy sets with `NUXT_PUBLIC_SOURCE_URL` or `--build-arg SOURCE_URL`.

The administrator's way back is a file `recover-admin` in the data folder and a restart: one recovery link appears in the log. `X-Forwarded-For` counts for the limits only with `BLAZONRY_TRUST_PROXY=true`, and then its last value.

## Driving it

`docker-smoke.sh` is not a journey of the browser; it proves the image. Preconditions: Docker is running.

- `.claude/skills/verify-blazonry/scripts/docker-smoke.sh` (add `--no-build` to reuse the image tagged `blazonry:verify`). It builds the image, starts a container with a new volume, and checks: healthy, `/api/health`, the pages answer 200, not root, the database and secret in the volume, the headers, the footer's source link, the interview route refusing a visitor. Then it runs the journeys `onboarding`, `projects` and `export` against the container, removes the container, starts a new one on the same volume, and checks that `/setup` stays closed, that no setup token is announced again and that the `account` journey signs the owner in with the passkey made before. It also makes `recover-admin`, restarts, and checks that the log holds an open recovery link for the administrator and that the file is gone. It removes the container, the volume and the image it made.
- **Proof.** `.verify/artifacts/<run-id>-docker/docker/smoke.log`, `build.log`, `container.log`, and the journeys' folders next to it.

## Gotchas

- An empty build argument would overwrite the source address with nothing: the Dockerfile gives `SOURCE_URL` the upstream address as its default.
- The image installs the production packages again instead of copying them, because the server loads its packages from `node_modules` (see `nuxt.config.ts`).
- The smoke test uses the scripted model: it proves the image, not a provider key. A real model is set with `BLAZONRY_MODEL` and its key in the container's environment.

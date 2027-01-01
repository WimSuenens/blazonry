# Operating Blazonry

For whoever runs an installation.

## What runs

One Node 24 process. It serves the app and its API and keeps its data in one folder. It calls out only where this page says.

| Setting | What it does |
|---|---|
| `BLAZONRY_DATA_DIR` | The folder with `blazonry.db` and `secret.key`. In the image: `/data`, the one volume. |
| `BLAZONRY_MODEL` | The model the interview, the drawings and the review use, as a Mastra id such as `anthropic/claude-haiku-5-5`. Empty: a scripted model that needs no key and always answers the same. |
| the provider key | For example `ANTHROPIC_API_KEY`. The administrator can also save a key per user in the app. |
| `BLAZONRY_SECRET` | Encrypts the keys saved per user (32 characters or more). Empty: Blazonry makes one in the data folder. |
| `BLAZONRY_SETUP_TOKEN` | The token for `/setup`. Empty: a random one is written to the log while there is no administrator. |
| `BLAZONRY_ORIGIN` | The address people open Blazonry on, when it differs from what the server sees. Passkeys and the cross-site check need it behind a proxy. |
| `BLAZONRY_TRUST_PROXY` | `true` when a reverse proxy is in front: limits on attempts count the address it adds to `X-Forwarded-For`. Off by default. |
| `BLAZONRY_CONTEXT_ALLOW_PRIVATE` | `true` lets the context step and the review read addresses inside a private network. Off by default. |
| `BLAZONRY_NO_LOOKUPS` | `true` stops every outbound lookup other than the model: icon sets, licence texts and the letters of open fonts are not fetched. |
| `NUXT_PUBLIC_SOURCE_URL` | Where this copy's source is, shown in the footer. Set it when you build a modified copy. |
| `NUXT_PUBLIC_MARKETING` | `true` shows Blazonry's marketing page at `/`, as blazonry.dev does. Off by default: `/` then opens the app, or the sign-in page. |
| `PORT`, `NITRO_HOST` | Where the server listens. The image uses `3000` on `0.0.0.0`. |

## Behind a proxy

Put TLS in front. Pass the host and the protocol (`X-Forwarded-Host`, `X-Forwarded-Proto`) and set `BLAZONRY_ORIGIN` to the public address, for example `https://blazonry.example.org`. Passkeys are tied to that host name: changing the name makes every passkey unusable, and recovery links from the administrator are then the way back in. Streams of the interview are server-sent events: do not let the proxy buffer them.

Blazonry sets `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` and `Permissions-Policy` on every response. It does not set `Strict-Transport-Security`: that belongs to the proxy that terminates TLS.

Set `BLAZONRY_TRUST_PROXY=true` there too. Without it every visitor counts as the proxy and shares one limit. With it and no proxy, a client can pick its own address and dodge the limits.

## The administrator lost every passkey

Someone who can reach the server makes a file and restarts. The log then shows one recovery link, which works once and for seven days.

```
docker compose exec blazonry touch /data/recover-admin
docker compose restart blazonry
docker compose logs blazonry
```

Without Docker, create `recover-admin` in the data folder and restart. The file is removed when the link is made. The link starts with `BLAZONRY_ORIGIN`, or with `http://localhost:3000` when that is not set.

## Backups and upgrades

Back up the whole data folder or volume while the server runs or stopped. It holds the database (WAL mode, so copy the `-wal` and `-shm` files with it) and `secret.key`. A database without its secret loses the saved model keys, not the brand books.

```
docker compose pull   # or: git pull && docker compose build
docker compose up -d
```

The database migrates itself on start. There is no downgrade: restore the backup to go back.

## What leaves the machine

- **The model provider** gets the context the owner adds, the text of a document the owner wants summarised, the answers, the decisions, the pieces under review and the drawing briefs. Nothing else.
- **Documents** are read in the browser: the file never reaches the server. Its text does, for the summary, and is not stored. The summary the owner adds is.
- **Websites** the owner names as context, or has reviewed by address, are read from the server, a reviewed page with its style sheets. The page itself is not stored. The part of its address after `?` is not either. The text goes to the model provider when a model is set.
- **jsDelivr** serves the icon sets (Heroicons, Lucide, Tabler) and their licence texts. They are fetched when an owner measures or uses a set. Only the set name is in the request. It also serves the letters of open fonts (Fontsource), which the app shows when the owner chooses typefaces and until there is a font file. Only the name of the font is in the request, and the server makes it, not the browser. `BLAZONRY_NO_LOOKUPS=true` switches both off; the app then says that it shows another typeface. The fonts to install for the Word and PowerPoint templates come from there too, by the name of the font, when somebody downloads them.

No analytics, no telemetry, no email: invitations and recovery links are one-time links that a person sends.

## Health

`GET /api/health` answers `{"ok":true}` when the database answers, and 503 otherwise. It carries nothing else. The image's health check uses it.

## Checking an installation

`.claude/skills/verify-blazonry/scripts/docker-smoke.sh` builds the image and starts it with one volume. It drives the sign-up and export journeys against the container. Then it starts a new container on the same volume and checks that the administrator and the passkeys are still there. It removes what it made.

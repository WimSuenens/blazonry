# Blazonry

*Say it once. Precisely.*

Blazonry is an open-source, self-hosted app that takes a company from nothing to an approved brand: an AI-guided interview turns strategy and identity into numbered decisions, the owners approve them, and the app delivers the files (style guide, logo, design tokens, templates).

Status: early. Nothing is released yet.

Licence: [AGPL-3.0](LICENSE).

## Development

```
pnpm install
pnpm dev                # http://localhost:3000, the interview is on each project page
pnpm test               # unit tests (Vitest)
pnpm test:e2e           # builds the server and drives it in a browser (Playwright)
pnpm lint && pnpm typecheck
pnpm tokens            # app/assets/css/tokens.css from branding/brand.tokens.json (build does it too)
pnpm screenshots       # photographs the demo components for the marketing page into public/screens/
```

The marketing page is in English (`/`), Dutch (`/nl`) and French (`/fr`); its texts are in `i18n/locales/`. It is styled from the brand: `branding/brand.md` holds the decisions and `branding/brand.tokens.json` the colours and fonts. The pictures on the page are the app's own components in demo mode (`/demo/<name>`); run `pnpm screenshots` after changing one, then build again.

Without `BLAZONRY_MODEL` the interviewer runs on a scripted model (see `.env.example`).

### Accounts, roles and keys

Everyone signs in with a passkey; there are no passwords. A new installation has no administrator: open `/setup` and enter the setup token (`BLAZONRY_SETUP_TOKEN`, or the random one in the server log). There is one administrator per installation, and the database enforces it.

- The **administrator** invites **owners**, sets a model key per user, and can make a recovery link for anyone who lost their passkeys. The administrator reads a project only when its owner allows it, read only, until the owner withdraws it.
- An **owner** makes projects and invites **collaborators** into them.
- Invitations and recovery links are one-time links that the inviter sends. Blazonry sends no email.
- A model key set for a user is stored encrypted (AES-256-GCM, bound to that user) and is never sent to a browser. The key of the installation (`BLAZONRY_MODEL` and its provider variable) serves users without a key of their own, unless the administrator switches that off.

Data lives in `BLAZONRY_DATA_DIR` (`blazonry.db`, `secret.key`). Back up the whole folder. Blazonry needs Node 24, whose built-in `node:sqlite` it uses.

### The interview and the brand book

Each project has a brand book. The owner answers 36 questions of strategy and identity, one card at a time, in the order of the [branding plugin](https://github.com/WimSuenens/agent-plugins): Purpose, Audience, Positioning, Personality and tone, Core message, Rules, Naming, Colour, Type and Imagery. Every card has a recommended answer and a note, "Why do we ask this?". An answer becomes a numbered draft decision; a skipped question writes nothing and comes back last. The Logo comes later.

- Before the interview the owner adds **context**: a description in their own words and websites that Blazonry reads. The interview recommends answers only from that and from earlier decisions. With neither, a question is open. Addresses inside a private network are not read (`BLAZONRY_CONTEXT_ALLOW_PRIVATE=true` lifts that). What you add goes to the model provider.
- The book is `brand.md` in format 1 of the plugin: export it from the brand page, or import one. An import is checked like the plugin checks it and refused with its line numbers when it is not valid. Export, import and export again gives the same file.
- The owner can hand a section to a collaborator. That person interviews only that section; the owner interviews the rest.
- Approving decisions is not built yet. Every decision stays a draft.

### Running a built server

`pnpm build` writes `.output/`, but the server loads its packages from the project's own `node_modules`: Mastra imports its AI SDK packages under npm aliases that Nitro's file tracing cannot copy (see `nuxt.config.ts`). Start it from the project folder after `pnpm install --prod`, which is what the Docker image will do.

# Blazonry

*Say it once. Precisely.*

Blazonry is an open-source, self-hosted app that takes a company from nothing to an approved brand: an AI-guided interview turns strategy and identity into numbered decisions, the owners approve them, and the app delivers the files (style guide, logo, design tokens, templates).

Status: early. Nothing is released yet.

Licence: [AGPL-3.0](LICENSE).

## Development

```
pnpm install
pnpm dev                # http://localhost:3000, the interview spike is at /spike
pnpm test               # unit tests (Vitest)
pnpm test:e2e           # builds the server and drives it in a browser (Playwright)
pnpm lint && pnpm typecheck
pnpm tokens            # app/assets/css/tokens.css from branding/tokens.json (build does it too)
pnpm screenshots       # photographs the demo components for the marketing page into public/screens/
```

The marketing page is in English (`/`), Dutch (`/nl`) and French (`/fr`); its texts are in `i18n/locales/`. It is styled from the brand: `branding/brand.md` holds the decisions and `branding/tokens.json` the colours and fonts. The pictures on the page are the app's own components in demo mode (`/demo/<name>`); run `pnpm screenshots` after changing one, then build again.

Without `BLAZONRY_MODEL` the interviewer runs on a scripted model (see `.env.example`).

### Running a built server

`pnpm build` writes `.output/`, but the server loads its packages from the project's own `node_modules`: Mastra imports its AI SDK packages under npm aliases that Nitro's file tracing cannot copy (see `nuxt.config.ts`). Start it from the project folder after `pnpm install --prod`, which is what the Docker image will do.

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
```

Without `BLAZONRY_MODEL` the interviewer runs on a scripted model (see `.env.example`).

### Running a built server

`pnpm build` writes `.output/`, but the server loads its packages from the project's own `node_modules`: Mastra imports its AI SDK packages under npm aliases that Nitro's file tracing cannot copy (see `nuxt.config.ts`). Start it from the project folder after `pnpm install --prod`, which is what the Docker image will do.

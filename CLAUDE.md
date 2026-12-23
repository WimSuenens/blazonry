# Blazonry

Open-source, self-hosted, AI-guided brand building. Nuxt 4, Mastra and AG-UI. Names in code are English.

## Verification

`.claude/skills/verify-blazonry` launches the built app, drives its user paths and keeps the proof. Use it at the end of every slice, and keep it in step with the app: a slice that adds or changes a user-facing path also updates `features/` and `drive.mjs` there. `/pstack:maintain-verification-skill` audits it.

## Agent skills

### Branding

User-facing text, UI and documents follow the brand file. See `docs/agents/branding.md`.

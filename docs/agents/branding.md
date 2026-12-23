# Branding

How this repo's skills follow the brand. The brand is `branding/brand.md`, written by the `branding` plugin.

- **Read it before writing anything the audience sees**: copy, UI text, error messages, documentation, release notes, marketing pages. A decision marked `[approved]` binds. A decision marked `[draft]` is a proposal: follow it, and say when it decided something.
- **Colours and fonts in code come from `branding/tokens.json`**, never from a value typed again. The file is generated from `brand.md` by the branding plugin's `tokens.mjs`; do not edit it, change the brand instead and generate it again. The app's stylesheet is `app/assets/css/main.css`; it still carries the Nuxt UI starter look (Public Sans, green) and is to be restyled from these tokens in the marketing-page slice, not before.
- **The name is spelled as the Naming decisions say.** Tone follows Personality and tone: sentence length, the person addressed, the verb on a button, exclamation marks.
- **To change the brand, use the branding skills** (`/branding:strategy`, `/branding:identity`). Do not edit `brand.md` by hand without running `node <branding plugin>/scripts/brand.mjs check branding/brand.md` afterwards.
- **Review user-facing changes with `/branding:review`**: it names each decision a text or screen breaks, with evidence and a fix.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="branding/assets/logo-mono-argent.svg">
    <img src="branding/assets/logo.svg" alt="Blazonry" width="320">
  </picture>
</p>

# Blazonry

*Say it once. Precisely.*

Blazonry is an open-source, self-hosted app that takes a company from nothing to an approved brand: an AI-guided interview turns strategy and identity into numbered decisions, the owners approve them, and the app delivers the files (style guide, logo, design tokens, templates).

Status: complete for a first version, not yet released. It works end to end and is checked by unit tests, browser tests and a set of scripted user journeys; nothing has run in production yet. [Known limits](#known-limits) are listed below.

Licence: [AGPL-3.0](LICENSE).

## What it makes

One project per company. The owner and the people they invite work through these steps; each ends in files that go into one `branding/` folder:

1. **Context**: a description, documents and websites, so the interview never invents a fact about the company.
2. **Interview**: eleven parts, one card at a time. How many questions it takes depends on the answers. Answers become numbered decisions (`brand.md`), and each remembers which earlier decisions it rests on.
3. **Approval and presentation**: the owners approve decisions; a presentation lets readers comment and send proposals back.
4. **Style guide, tokens, fonts**: `style-guide.html` (from an approved book), design tokens as JSON and CSS, open fonts embedded with their licence text.
5. **Logo and icons**: logo concepts drawn by the model and checked against the palette. Icons come from a library set, measured against the decided stroke, or are drawn for the brand.
6. **Templates**: a square social post, a one-pager, a letterhead, a quote and a report (also for Word), an email signature and slides (also for PowerPoint), chosen from lo-fi mockups and built from the book.
7. **Review**: any text, HTML, SVG or CSS file, or page of your site checked decision by decision against the book.

The folder follows format 1 of the [branding plugin](https://github.com/WimSuenens/agent-plugins), so its skills and checks work on it.

## Run it with Docker

```
# Set BLAZONRY_MODEL and its provider key in .env. Behind a proxy, also set BLAZONRY_ORIGIN and BLAZONRY_TRUST_PROXY.
cp .env.example .env
docker compose up -d
# The setup token is in the log for as long as there is no administrator.
docker compose logs blazonry
```

Open the address, then `/setup`. The image runs as an unprivileged user, keeps everything in one volume (`/data`: the database and the secret) and answers `/api/health`. [docs/operating.md](docs/operating.md) covers settings, a reverse proxy, backups, upgrades and what Blazonry sends to outside services.

## Development

```
pnpm install
pnpm dev                # http://localhost:3000, the interview is on each project page
pnpm test               # unit tests (Vitest)
pnpm test:e2e           # builds the server and drives it in a browser (Playwright); E2E_BROWSER=webkit or firefox picks another
pnpm lint && pnpm typecheck
pnpm tokens            # app/assets/css/tokens.css from branding/brand.tokens.json (build does it too)
pnpm screenshots       # photographs the demo components for the marketing page into public/screens/
```

The marketing page shows only with `NUXT_PUBLIC_MARKETING=true`; without it `/` opens the app or the sign-in page. It is in English (`/`), Dutch (`/nl`) and French (`/fr`); its texts are in `i18n/locales/`. It is styled from the brand: `branding/brand.md` holds the decisions and `branding/brand.tokens.json` the colours and fonts. The pictures on the page are the app's own components in demo mode (`/demo/<name>`); run `pnpm screenshots` after changing one, then build again.

Without `BLAZONRY_MODEL` the interviewer runs on a scripted model (see `.env.example`).

### Accounts, roles and keys

Everyone signs in with a passkey; there are no passwords. A new installation has no administrator: open `/setup` and enter the setup token (`BLAZONRY_SETUP_TOKEN`, or the random one in the server log). There is one administrator per installation, and the database enforces it.

- The **administrator** invites **owners**, sets a model key per user, and can make a recovery link for anyone who lost their passkeys. The administrator reads a project only when its owner allows it, read only, until the owner withdraws it.
- An **owner** makes projects and invites **collaborators** into them.
- Invitations and recovery links are one-time links that the inviter sends. Blazonry sends no email.
- A model key set for a user is stored encrypted (AES-256-GCM, bound to that user) and is never sent to a browser. The key of the installation (`BLAZONRY_MODEL` and its provider variable) serves users without a key of their own, unless the administrator switches that off.

Data lives in `BLAZONRY_DATA_DIR` (`blazonry.db`, `secret.key`). Back up the whole folder. Blazonry needs Node 24, whose built-in `node:sqlite` it uses.

### The interview and the brand book

Each project has a brand book. The interview works through its eleven parts: Audience, Purpose, Positioning, Personality and tone, Core message, Naming, Colour, Type, Logo, Imagery and Rules. There is no fixed list of questions. The server knows what each part must yield and names what is still needed; the interviewer chooses the question, follows up on a thin answer, and leaves out what the owner already said. Questions come in rounds of at most three cards, each with a note, "Why do we ask this?". A card has a recommended answer when there is something to base it on. For why the work matters, the values and the character it has none: the owner answers first, with hints. After a round the interviewer says what it understood and shows the decisions of that part. The owner's yes writes and approves them; a collaborator's yes writes drafts. A skipped question writes nothing and comes back last.

- Before the interview the owner adds **context**: why the brand is needed now, what exists, what customers recognise, a description in their own words, summaries of documents, and websites that Blazonry reads. A Word file, PDF or text file is read in the browser. The model summarises its text, and the owner checks that before it is added. The interview recommends answers only from that and from earlier decisions. With neither, a question is open. Addresses inside a private network are not read (`BLAZONRY_CONTEXT_ALLOW_PRIVATE=true` lifts that). What you add goes to the model provider.
- Next to the questions stands the **first encounter** of a customer with the brand: a drawing of a website, a van or a shop. What is open is hatched, and under it stands which decision changed what. After the tone the owner chooses between three directions in grey. Colour and type come later.
- Before a part is written, its lines are compared with each other and with the book. What can be counted is counted; the model reads the pairs, one new line at a time. When two decisions cannot both hold, the owner sees both and chooses. Nothing changes without that choice. A decision that rests on one that changed is marked to look at again. After an import or an edit on the brand page, the owner compares the whole book with itself there. The comparison can miss a contradiction.
- A statement about customers is marked as an **assumption** until the owner says customers confirmed it. The interview ends with five questions to ask them. The mark is kept in the database, not in `brand.md`.
- The book is `brand.md` in format 1 of the plugin: export it from the brand page, or import one. An import is checked like the plugin checks it and refused with its line numbers when it is not valid. Export, import and export again gives the same file.
- The owner can hand a section to a collaborator. That person interviews only that section; the owner interviews the rest.
- A decision remembers the earlier decisions it rests on; the brand page shows them. That is kept in the database, not in `brand.md`: after an import it stays for the decisions that came back word for word. Removing a decision opens what it settled again.
- The owners approve decisions one at a time or all at once. A change to an approved decision needs a reason, takes it back to draft and raises the version.

### Running a built server

`pnpm build` writes `.output/`, but the server loads its packages from the project's own `node_modules`: Mastra imports its AI SDK packages under npm aliases that Nitro's file tracing cannot copy (see `nuxt.config.ts`). Start it from the project folder after `pnpm install --prod`, which is what the Docker image does.

## Known limits

- The model's drawings are concepts. A designer finishes a logo or an icon set, and nobody has checked the name against trademarks or domains.
- The templates are examples to finish. Word and PowerPoint need the brand fonts on the computer; the open ones are in the folder to install. Some email programs drop the image when a signature is pasted; the logo is then added by hand.
- Texts that the app writes are in English, Dutch and French. A sentence with a name or a number inside, in an error from the server, stays English. A native reader has not yet read the Dutch and French copy.
- A review measures what text and files can show. Colour shares, contrast, placement and images are not measured.
- Passkeys were driven in Chromium only. The browser tests also run in Firefox and in WebKit, the engine of Safari, but not in Safari itself.
- One administrator and one SQLite database per installation. There is no clustering.

## Source and licence

Blazonry is free software under the [AGPL-3.0](LICENSE). Every page footer links to the source. If you change Blazonry and run it for others, say where your source is. Build with `NUXT_PUBLIC_SOURCE_URL`, or `docker build --build-arg SOURCE_URL=...`. Third-party material is listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

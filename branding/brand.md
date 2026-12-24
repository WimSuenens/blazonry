---
format: 1
status: approved
version: 3
language: en
name: Blazonry
colours:
  - role: background
    name: Argent
    hex: "#F5F2EA"
  - role: text
    name: Sable
    hex: "#1A1B22"
  - role: primary
    name: Azure
    hex: "#1E3A6D"
  - role: secondary
    name: Or
    hex: "#C9A227"
  - role: highlight
    name: Gules
    hex: "#9E2A2B"
fonts:
  - role: heading
    family: Fraunces
    licence: open
    fallback: serif
    file: assets/fonts/Fraunces-Variable.ttf
  - role: body
    family: Inter
    licence: open
    fallback: sans-serif
    file: assets/fonts/Inter-Variable.ttf
logo_status: concept
logo:
  - variant: primary
    path: assets/logo.svg
  - variant: mono
    path: assets/logo-mono.svg
  - variant: mono-argent
    path: assets/logo-mono-argent.svg
  - variant: icon
    path: assets/logo-icon.svg
icons:
  - set: Heroicons
    source: https://github.com/tailwindlabs/heroicons
    licence: open
    size: 24
    stroke: 1.5
---

# Blazonry

## Purpose

- D1 [approved] Exists to give owners of small companies a brand they can check: every choice is one numbered, written decision, not a mood. After the interview the owner holds an approved brand and the files that follow from it.
- D2 [approved] Blazonry never approves a decision without the owner, never delivers a logo without the decisions behind it, and never calls a brand "approved" while one decision is still draft. Exception: none.
- D3 [approved] Success after 12 months: 500 GitHub stars on the public repository. Self-hosted installations cannot be counted without telemetry, which Blazonry does not send.

## Audience

- D4 [approved] Owners of companies with 1 to 25 people, in Europe, aged 30 to 60, who have no designer and have so far made their logo, site and documents themselves or with a freelancer, one job at a time.
- D5 [approved] Decides alone and within one week. Spends no money on the tool itself (open source, self-hosted), up to € 500 on a font licence or a print order, and pays the language model provider of their choice directly, estimated at up to € 20 per brand project. Wants to finish the interview in at most 3 sessions of 45 minutes.
- D6 [approved] Not for agencies that need many client brands in one workspace (a later phase), and not for people who want a logo in 30 seconds without decisions.
- D7 [approved] Meets Blazonry first on the project's GitHub page and on blazonry.dev, found through a search for "brand guidelines for a small business" or through a freelancer or developer who installs it for the owner.

## Positioning

- D8 [approved] The audience has three kinds of alternative: logo and brand generators that produce a logo and stop, a freelancer or agency paid per job, and doing it alone in a text or design tool without written rules.
- D9 [approved] Blazonry turns a brand into numbered, checkable decisions and then into the files used every day (style guide, logo, design tokens, templates); generators produce a logo and stop. The audience can verify it: every decision has a number, a status and a reason, and every file names the brand version it comes from.
- D10 [approved] Three proofs the audience can check: the source code is public under AGPL-3.0; every question has a "Why do we ask this?" with a principle and an evidence grade, never a statistic; every file Blazonry makes names the brand version and says "not yet approved" while one decision is still draft.
- D11 [approved] Positioning statement: "For owners of small companies who have no designer, Blazonry is the app that turns a brand into numbered, checkable decisions and then into the files they use every day, because every decision has a number, a status and a reason, and every file names the brand version it comes from."

## Personality and tone

- D12 [approved] Personality in order of weight: precise, calm, knowledgeable. Not flashy, not chatty.
- D13 [approved] Sentences have at most 20 words. Address the reader as "you", never "the user". Every button starts with a verb ("Approve decision", not "Submit"). No exclamation marks. A recommended answer is always labelled "Recommended", never "Suggested by AI". Exception: none.
- D14 [approved] Words always used: decision, brand, approve, evidence, recommended. Words never used: magic, instantly, generate, stunning, AI-powered.
- D15 [approved] Form of address: English "you"; Dutch "je"; French "vous".

## Core message

- D16 [approved] Core line: "Say it once. Precisely."
- D17 [approved] Supporting line for proof 1 (public code): "Read every line of the code: it is open and AGPL-3.0."
- D18 [approved] Supporting line for proof 2 (reasons): "Every question says why we ask it, and on what evidence."
- D19 [approved] Supporting line for proof 3 (versioned files): "Every file names its brand version, and says if it is not yet approved."

## Rules

- D20 [approved] The core line appears at the top of the README and in the hero of blazonry.dev. It never appears over an image, and never in a file made for a user's own brand, because those files carry that brand and not Blazonry's. Exception: none.
- D21 [approved] No comparison with a named competitor. No claim without one of the three proofs of D10. No statistic in a "Why do we ask this?" text, only a principle and an evidence grade. Exception: none.
- D22 [approved] The maintainer of the repository approves every exception to a rule, and each exception is written as a line under Changes in brand.md.
- D23 [approved] Any text about trademarks, domain names, licences or data protection is checked by the maintainer before use. The only allowed claim about the name is: free on npm and as blazonry.dev at the time of checking, no trademark search done. Blazonry gives no legal advice about a user's brand.

## Naming

- D24 [approved] The name is Blazonry: one capital B, never BLAZONRY and never "Blazon" as a short form. Lowercase appears only where a system demands it: blazonry.dev, the npm package and the repository name. Never with a suffix or an article ("Blazonry AI", "Blazonry.io", "the Blazonry"). Exception: none.
- D25 [approved] The name was tested aloud and in writing by the maintainer only, in English, Dutch and French; no unwanted meaning was found. No native-speaker test and no trademark or domain search beyond D23.

## Logo

- D31 [approved] The logo is a symbol and the name side by side: a shield blazoned "Azure, a chevron reversed Or", then the name in the heading font at weight 600. Four variants: primary, mono (Sable), mono-argent (Argent) and icon (the shield alone).
- D32 [approved] Clear space on all sides equals the vertical thickness of the chevron, one fifth of the symbol's height. Minimum width 96 px on screen and 30 mm in print.
- D33 [approved] The logo sits on Argent or Sable only. On Argent it is the primary or the mono version; on Sable only the mono-argent version, because Azure on Sable is colour on colour (D28). Exception: none.
- D34 [approved] Never stretched, recoloured outside the palette, given a shadow, gradient or outline, or placed on a photo without a solid Argent or Sable field. The chevron is never moved, tilted, flipped or removed. Exception: none.

## Colour

- D26 [approved] The palette has five roles, named after heraldic tinctures: background (Argent), text (Sable), primary (Azure), secondary (Or) and highlight (Gules). Argent and Or are the metals, Sable, Azure and Gules the colours.
- D27 [approved] Argent or Sable fills at least 60% of every surface. Azure appears only on links, the main button and the logo, at most 15% of a surface. Or appears only as a fill, border or ornament, at most 5%. Gules appears only on warnings, errors and destructive actions, at most 2%. On the marketing page, at most three sections may be filled with Azure.
- D28 [approved] Rule of tincture: a metal (Argent, Or) is placed on a colour (Sable, Azure, Gules) or a colour on a metal; never colour on colour, never metal on metal. Or is never text on Argent; on Azure or Sable it may be text; on Gules only for text of 24 px or larger (3.07:1). Body text is Sable on Argent or Argent on Sable. Exception: none.

## Type

- D29 [approved] Two fonts only: a heading font and a body font, both under the SIL Open Font License 1.1 and embedded from the files in branding/assets/fonts.
- D30 [approved] Headings use the heading font at weight 600; body text uses the body font at weight 400, 17 px, line height 1.6; at most 66 characters per line; three heading sizes above body text. Never all capitals, never letter-spacing on headings, never italic in headings. Exception: none.

## Imagery

- D35 [approved] The main image type is flat graphic shapes in the five palette colours (shields, bands, grids, numbered cards). No photographs.
- D36 [approved] Images never show stock photos, people at laptops, robots, glowing brains or sparkles. Exception: none.
- D37 [approved] Image ratio 3:2, and 1:1 for social images. At most one image per section. Flat fills only, no gradients and no shadows. On the marketing page, one image may be a composition of several files of one example brand, and the visitor may switch between three example brands.
- D38 [approved] Icons are outline icons on a 24 px grid with a 1.5 px stroke, Sable on Argent or Argent on Sable; Azure only for the active state.

## Changes

- v2 (2026-12-24): D27 and D37 changed: the marketing page may fill up to three sections with Azure and show one composition of the example brand's files, so it looks different from the app.
- v3 (2026-12-24): D37 changed: the marketing page shows three example brands from different trades, one at a time.

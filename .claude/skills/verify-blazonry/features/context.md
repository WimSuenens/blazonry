# Context

Before the interview the owner tells Blazonry what they know about the company: their own words, documents that the model summarises, and websites that Blazonry reads for them. The interview recommends answers only from this and from the owner's earlier decisions. With neither, a card is open: no recommendation, an answer box.

## Sub-features

- `context-text` the owner adds a description (`Your description`, `Add the description`).
- `context-document` the owner chooses a Word file (.docx), a PDF or a text file (`Choose a document`). The browser reads it (`app/utils/read-document.ts`); the file is never sent. `Summarise the document` sends its text, at most 100,000 characters (`document-cut` says when it is longer), and the model answers with a summary. The owner checks it (`document-summary`) beside the text (`document-text`) and adds or discards it. Nothing is added before `Add the summary`, and only the summary is kept, with the name of the file. `document-stray` names numbers that are not in the document. What cannot be read (an old .doc, a scan, a password, another kind) says why.
- `context-url` the owner adds a website (`Web address`, `Read the website`); Blazonry keeps what a reader would see: title, description, headings and text, capped.
- `context-start` (`start-form`) three questions about where the owner stands: why now, what exists, what customers recognise (`Save your answers`, `start-saved`). They count as a source and the interviewer reads them first.
- `context-edit` the owner edits what the interview reads (`What the interview reads`, `Save`) and removes a source (`Remove`).
- `context-refuse` an address inside the network, a login in the address, an unusual port or another scheme is refused in plain words, and nothing is added.
- `context-basis` the state says what a recommendation rests on (`context`, `decisions`, `none`); with `none` the card has no recommendation and the state holds no example.
- `context-banner` the interview page of an owner without context says so and links to the context page.

## How to get to it (user POV)

- Owner: open a project, follow `Add context`. Collaborators and an administrator with a grant can read the context, not change it.

## Driving it with drive.mjs

Preconditions: a launched instance, the owner exists (`onboarding`).

- **Run.** `node .claude/skills/verify-blazonry/scripts/drive.mjs "$RUN_ID" context`. The journey makes a project, sees the banner `You have not told us about the company yet.`, adds a description, edits and saves it, answers two of the three start questions and finds them after a reload, tries four addresses (this instance's own URL, `127.0.0.1`, the cloud metadata address, `ftp://`) and gets a message each time with no source added, starts the interview and finds a recommendation, removes the source, empties the start questions and finds the state without context again.
- **Document.** `drive.mjs "$RUN_ID" context-document`: three files that cannot be read, a Word file that is summarised, corrected and added, a PDF that is discarded, and no request with the file in it.
- **Other journeys.** Every journey that takes a recommendation adds context first through `POST /api/projects/<id>/context`. `interview-skip-why` and `agent-stream` also assert open cards for a project without context.
- **Proof.** `.verify/artifacts/<run-id>/context/1-no-context.png` to `5-removed.png` (with `.aria.txt`).

## Gotchas

- Reading a website that works is not driven here: the instance refuses private addresses (the default) and the journey does not depend on an outside site. The Playwright test `context.spec.ts` reads a page from a server of its own, with `BLAZONRY_CONTEXT_ALLOW_PRIVATE=true`; `fetch-page.test.ts` covers redirects and the address check.
- A redirect from a public site to a private address is refused by unit test only, not by a journey.
- What the owner adds goes to the model provider that runs the interview. The page says so.
- The extract of a website is cut, not summarised by a model. A document is summarised: one call, or two when the first holds a number the document does not.
- Without a model the summary is the first three sentences, so nothing here proves the quality of a real one.
- One source holds at most 20,000 characters, and the interviewer reads 24,000 in all: own words first, then documents, then websites.

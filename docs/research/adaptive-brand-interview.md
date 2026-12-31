# An adaptive brand interview: what the sources support

Researched 31 December 2026. Question: can Blazonry replace its 36 fixed questions with fixed topics, a variable number of questions, reopened decisions and visuals from the first answer?

**Short answer.** Yes to fixed topics with a variable number of questions. Yes to reopening decisions, but we must design it ourselves: the grilling skill does not. Yes to early visuals, if they start rough, stay editable and offer real alternatives. A polished picture after answer one, and a progress bar that slows down, are the two parts the evidence argues against.

**Evidence grades.** *Strong*: several studies or a meta-analysis agree. *Mixed*: one or few studies, small samples, or a different setting. *Convention*: practitioners do it; we found no test. *Spec*: official documentation or source code. *Inference*: our reasoning. "(Abstract)" means we read only the abstract.

**Where we start.** `bank.ts` holds 36 questions in 10 sections; the eleventh, Logo, has none. `plan.ts` asks the first open question whose prerequisite *sections* are settled. `instructions.ts` says never to go back to a settled question. `session.ts` stores a decision, but not what it rests on. Worth keeping: the server, not the model, decides what comes next.

## 1. Grilling

Read in version 1.3.1 of the author's public repository: [SKILL.md][grill], its [documentation page][grilldoc], the [grill-me page][grillme] and [domain-modeling][domain]. Grade: *spec* for what it says, *convention* for whether it works; the author gives no measurements.

| Mechanic | What it prescribes |
|---|---|
| Design tree | "Every decision branches into the decisions that hang off it." |
| Frontier | Every decision whose prerequisites are settled: what can be asked now without guessing. |
| Round | Ask the whole frontier at once, numbered, then wait. Recompute it after the answers. |
| Recommendation | Every question carries a recommended answer. |
| Facts and decisions | Facts are the agent's job to look up. Decisions are the user's. |
| Stop | The frontier is empty, *and* the user confirms a shared understanding. |
| Count | No cap, on purpose: "Some plans need three questions and some need fifty." |

One question at a time is a supported setting ([docs][grilldoc]).

**What it does not cover**

- **Reopening.** The skill text never mentions reopening a settled decision. The documentation has one passage: the agent chooses the frontier "by judgement; it does not compute it from a graph", so it can miss that one answer should have changed another. "The only guard is to tell it. That reopens the affected branch in the next round." The user detects the problem, not the agent.
- **Contradictions.** Only the sibling skill domain-modeling handles them: it challenges a term that conflicts with the glossary, or a statement that conflicts with the code, and asks "Which is right?"
- **Taste.** The author calls questions such as "how should this interaction feel?" *ungrillable*: "You need something to react to before you can answer them" ([grill-me][grillme]). This is his strongest argument for visuals in the interview.
- **Passivity.** He names answering "agreed, agreed, agreed" as the failure mode ([grill-me][grillme]).

## 2. Adaptive elicitation

**Asking works, modestly.** In GATE, model-led elicitation beat user-written prompts in 6 of 10 settings on absolute score. Users generally found it less mentally demanding, especially labelling examples and yes/no questions. Not every difference was significant, and the tasks were small ([Li et al. 2023][gate]). *Mixed.*

**Choosing the next question.** BED-LLM picks the question with the highest expected information gain and beats plain prompting on 20 Questions and film preferences. The "users" were models. Its useful lesson: an answer is informative only if it would change what you conclude ([Choudhury et al.][bed]). *Mixed.*

**When to stop.** A value-of-information rule asks only while the expected gain exceeds the cost to the user. It matched or beat tuned baselines on four tasks. With a fixed number of questions, utility rose and then fell, and the best number varied by task ([Dong et al. 2026][voi]). *Mixed: simulated tasks*, but the most direct support for dropping "36".

**Question form.** GATE found no single best form. Open questions elicit "the broadest and most abstract" information; yes/no questions beat user-written prompts in every setting, not always significantly ([GATE][gate]). Open first, then forced choice, is our *inference*.

**Failure modes**

| Failure | Evidence |
|---|---|
| Missing things | Seven models elicited less than half of implicit requirements, and struggled consistently with *style* ([ReqElicitGym][req], abstract). |
| Useful questions come late | They often emerged in later turns ([same][req], abstract), so "nothing new lately" is a risky stop rule (*inference*). |
| Incomplete coverage | An interview bot fully elicited up to 60.94% of requirements, 73.7% including partial ones. Its error count was similar to human interviewers ([LLMREI][llmrei]). |
| Leading | The same bot's suggestions "occasionally influenced the direction" ([LLMREI][llmrei]). |
| Steering opinion | With an opinionated writing assistant, participants (N=1,506) were about twice as likely to argue its side. Their own opinions shifted too, and many did not notice ([Jakesch et al. 2023][jakesch]). |
| Sycophancy | Five assistants consistently showed it ([Sharma et al.][syc]). |
| Getting lost | Performance fell by 39% on average when a task was spread over turns. Models assume early and do not recover ([Laban et al. 2025][lost]). |

The steering result matters most. A recommended answer on every question is central to grilling, and also a plausible route to a brand book the model wrote. Jakesch tested writing, not interviews, so the transfer is *inference*.

## 3. Completeness without a fixed count

**Saturation is the wrong tool.** It describes when more *people* add nothing new: a review found 9 to 17 interviews in fairly homogeneous groups ([Hennink & Kaiser 2022][sat], abstract). It says nothing about one owner.

**Use coverage criteria.** Each topic gets a short list of *slots* that must be filled, waived with a reason, or marked not applicable. One rich answer may fill three. A topic is done when:

1. every required slot holds a decision that passes the existing counted-decision tests;
2. no decision in it is suspect;
3. the owner has confirmed the topic summary, which mirrors grilling's confirmation gate.

This is *inference*.

**Honest progress**

- Across 32 randomised experiments, a constant progress indicator did not significantly reduce drop-off. Fast-to-slow indicators reduced it; slow-to-fast ones increased it ([Villar et al. 2013][villar], abstract). *Strong, for web surveys.*
- In one experiment, 21.8% abandoned when early progress looked slow, against 12.7% with no indicator. The encouraging version, 11.3%, was not a reliable improvement ([Conrad et al. 2010][conrad]).
- We found no study of an indicator whose *total* changes. A growing total makes progress fall behind expectations, the condition Conrad found harmful (*inference*).

So never show "question 7 of about 30". Show topics: 11 is a true, fixed total. Within a topic, name what is still open. When a decision reopens, say so and why. Do not run the bar fast at first either: that exploits the finding by misinforming people.

## 4. Contradiction and revision

**The classic model.** Doyle's truth maintenance system records the *reasons* for each belief, so that when a contradiction appears it can trace and revise the assumptions behind it: dependency-directed backtracking ([Doyle 1979][doyle], abstract). De Kleer's variant tracks sets of assumptions, which makes it possible "to work effectively and efficiently with inconsistent information" ([de Kleer 1986][dekleer]). The lesson: store why, and tolerate a temporary conflict. *Established computer science; applying it to brand decisions is inference.*

**Decision records.** In Nygard's format a reversed decision is kept and marked superseded, with a reference to its replacement; numbers are never reused ([Nygard 2011][adr]). Blazonry never reuses a D-number either, but has no superseded status. *Convention.*

**Can a model detect contradictions?** Not reliably alone.

- In whole documents, four models judged self-contradiction at around 50% accuracy, near random. Numeric and negation conflicts were easiest; emotion and perspective were hard ([ContraDoc][contradoc]).
- Across document sets, the best configuration had 0.951 precision but 0.566 recall: a flagged conflict is usually real, but many are missed. Pairs were easiest, with accuracy up to 0.893; contradictions inside one document were hardest ([Gokul et al. 2025][ragcon]).

Both tested older models. What matters is the shape: pairs beat whole books, and tone, our own territory, is the weak spot. *Mixed.*

**Recommended model** (*inference*)

- A decision stores `restsOn: [D3, D7]`, the slot it fills and a status: `draft`, `approved`, `suspect` or `superseded`.
- **Check 1, code.** Contrast ratios, a forbidden word in the core line, sentence length, name spelling.
- **Check 2, model, in pairs.** Compare the new decision with its ancestors and its topic neighbours, one pair at a time. The output must cite both ids, quote both phrases and give one of `conflict`, `tension` or `none`. Code rejects ids or quotes that do not exist.
- **Check 3, once per topic.** A wider pass before the owner confirms, because pairwise checks miss conflicts among three decisions.
- **Propagation.** Changing D3 marks everything that rests on it `suspect`. Nothing is deleted or rewritten.
- **The owner decides.** One card shows both decisions side by side: keep the old, take the new, reword both, or keep both with a stated exception. Descendants are then confirmed in one batch.
- **No nagging.** Reopen only on new evidence, and remember "keep both", so the same pair is never raised twice.

## 5. Which topics are necessary

All frameworks below are *convention*: expert practice, not tested claims that a topic is necessary. GV calls its own sprint a "mix tape" of others' ideas ([Knapp 2017][gv]).

| Source | Topics |
|---|---|
| [GV Brand Sprint][gv] (full text) | 20-year roadmap; what, how, why; top three values; top three audiences; personality sliders; competitive landscape |
| [Wheeler][wheeler] (bookseller's page) | "Who are you? Who needs to know? Why should they care? How will they find out?" plus a five-phase process from research to governance |
| [Keller 2001][keller] (publisher's summary) | Identity, meaning, responses, relationships; six building blocks |
| [Aaker 1996][aaker] (university report on the book) | Brand as product, organisation, person and symbol |
| Kapferer's prism (secondary sources only) | Physique, personality, culture, relationship, reflection, self-image |

| Our section | Support |
|---|---|
| Purpose, Audience, Positioning, Personality | Recur most clearly. Treat as the required core. |
| Naming, Logo, Colour, Type, Imagery | The *expression* of a brand. GV treats these as later decisions its exercises make easier. |
| Core message | Close to Wheeler's "why should they care?" No source here supports our eight-word limit. |
| Rules | Related to Wheeler's governance phase. The three questions are our own. |

**Questions with the weakest support.** Icon stroke, image ratio, line length, font fallback and letter-spacing are production details, not brand foundations. Derive them as defaults that the owner can change. The 12-month number is our own addition too. Ask about languages only if there is more than one, and about icons only if they are used.

**What is missing**

- **Ranked values.** GV insists on three, with one most important. We ask for refusals and traits, not values.
- **More than one audience.** GV ranks three, and includes employees and partners.
- **The trigger.** GV advises against a sprint without one, such as naming or a logo. Asking "what do you need this for first?" would set the depth of each topic.
- **What already exists.** An owner with a name, logo or colours should be asked what must stay (*inference*).
- **Logo.** It is one of our 11 sections but has no question.

Personality is contested as a *measure*: scales are said to merge several dimensions of identity ([Azoulay & Kapferer 2003][azoulay], abstract). Use traits as a writing aid, not a score.

## 6. Visible progress and motivation

| Effect | Finding | Caution | Grade |
|---|---|---|---|
| Goal gradient | Café customers sped up near the reward; cards were completed about 16% faster than the first interval predicted. Effort *reset* after the reward ([Kivetz et al. 2006][kivetz]). | Loyalty rewards, not creative work. | Mixed |
| Endowed progress | Eight steps shown as ten with two done raised completion ([Nunes & Drèze 2006][nunes], abstract). | We found no independent replication. The head start is artificial. | Mixed |
| IKEA effect | Builders bid $1.46 for a finished box, against $0.59 when stopped before the end; N=39 ([Norton et al.][ikea], working paper). A conceptual replication calls it robust ([Sarstedt et al. 2017][ikearep], abstract). | It disappears when the work is not completed. | Mixed to strong |
| Labour illusion | People can prefer a longer wait that shows the work. With an unfavourable result, transparency made ratings worse ([Buell & Norton 2011][labor]). | Show only work that really happens. | Mixed |

None of these tested a visual that grows with an interview. That it motivates owners to finish is plausible, not proven.

**The counter-risk: fixation**

- In an experiment (N=60), people using an AI image generator had fewer ideas, less variety, lower originality and more fixation than the baseline. Some moved their fixation from the example to the AI images ([Wadinambiarachchi et al. 2024][fix]).
- Shown one design alone, people rated it higher and were more reluctant to criticise it than when it was one of three; 48 participants ([Tohidi et al. 2006][tohidi]). One preview will collect polite approval.
- Designers who made several prototypes before feedback got better results, more diversity and more confidence than those working serially; 33 participants, about half without design experience ([Dow et al. 2010][dow]).
- A counterpoint: a meta-analysis of 43 design studies found that examples narrow the range of ideas but make them more novel, and that few, uncommon examples help most ([Sio et al. 2015][sio], abstract fragments). Three stereotypes are no cure.

We found no direct test of early high-fidelity visuals on *brand owners*. Overall grade: *mixed*, but pointing one way.

**Fidelity ladder** (*inference*). Let precision follow what has been decided:

1. **First answers:** the owner's own words, typeset in a neutral style, on a page that visibly has empty places.
2. **Audience and positioning:** a map of alternatives, and a sample page with real sentences.
3. **Personality:** two or three clearly different directions, in greyscale or rough form, labelled as sketches.
4. **Colour, type and imagery:** real values, each linked to the decisions behind it.
5. **Logo:** last, in parallel.

Each change highlights what moved and names its cause: "calmer, because of D9". The owner sees the impact, and nothing undecided looks decided.

**Ethical line.** Dark patterns steer or deceive users into "unintended and potentially harmful decisions" ([Mathur et al. 2019][dark]). The EU Digital Services Act bars online platforms from deceptive or manipulative interfaces and singles out repeated requests for a choice already made ([Article 25][dsa]). Whether or not it applies to a self-hosted tool, it is a good test. Fine: true progress, credit for facts found on the owner's website, easy pause and export. Not fine: invented head starts, fake "thinking", shaming someone who leaves, or hiding that a decision was reopened.

## 7. Technology

Installed: `@ag-ui/core` and `@ag-ui/client` 1.0.6, `@ag-ui/mastra` 2.1.1, `@mastra/core` 1.91.0. Grade: *spec*, unless marked.

- **State events.** `STATE_SNAPSHOT` replaces the whole state. `STATE_DELTA` carries an RFC 6902 JSON Patch, applied atomically ([state events][agstate]). If a patch fails, the client keeps its prior value; the producer should send a snapshot when it cannot rule out divergence ([pattern][agsnap]).
- **What our adapter does.** From our reading of the installed bundle, it emits state from Mastra's own memory and stream. Blazonry's brand book lives in its own store, so it will not appear by itself. `stream-run.ts` already forwards every event, so the server can add a snapshot at the start of a run and after each write (*inference*, untested).
- **Start with snapshots.** The brand state is small and a snapshot repairs itself; add deltas later if needed (*inference*).
- **Question cards.** Today `ask_question` is a browser tool whose result is the answer. Keep it, and add typed variants: open, choice, compare, conflict. AG-UI is not a generative UI specification, but works with several and with custom ones ([docs][aggen]). Our own Vue components are safer than model-written markup (*inference*).
- **Structured output.** Mastra validates output against a Zod schema; `errorStrategy` is `strict` (default), `warn` or `fallback`. Some models cannot combine tools and structured output in one call ([docs][mastraso]). Run the contradiction check as a separate call without tools.
- **Evals.** `runEvals` supports gates that must score 1.0 and thresholds for softer scores ([docs][mastragates]). The documented ready-made checks come from `@mastra/evals`, which is not installed.

## Implications for Blazonry

1. **Replace the bank with topics and slots.** Keep the 11 topics; turn the 36 questions into slots marked required, conditional or derived. *Evidence: §2 stopping, §3. Confidence: mixed.*
2. **Compute the frontier in code.** Let `plan.ts` work on dependencies between slots, not sections. The model proposes wording and follow-ups. *§1, §2 getting lost. Mixed.*
3. **Choose the question that changes most.** Rank open slots by how many later decisions and visuals depend on them, then by uncertainty. *§2 information gain. Our inference.*
4. **Stop on coverage plus confirmation.** Never on a count, nor on the model's feeling that it is done. Limit follow-ups per slot, then offer "decide later". *§1, §2, §3. Mixed.*
5. **Show one card at a time, but announce the round.** *§1 supported setting. Convention.*
6. **Protect the owner's voice.** For purpose, values and personality, ask first and recommend after. Elsewhere, show each recommendation's source and track unchanged acceptance. *§2 steering, §1 passivity. Mixed.*
7. **Store reasons with every decision.** Add `restsOn`, `slot`, `suspect` and `superseded`. Do this first; reopening depends on it. *§4. Strong principle, our application.*
8. **Detect conflicts in layers and let the owner decide.** Code first, then pairs with cited ids, then one pass per topic. Remove the "never go back" instruction only when this exists. *§4. Mixed.*
9. **Show progress as 11 topics and named gaps.** No question total and no percentage. `shield.ts` now divides by a question total, so it needs slot coverage instead. *§3. Strong for surveys, inference here.*
10. **Grow the visual from answer one, along the fidelity ladder.** Rough first; every change names its decision. *§6. Mixed.*
11. **Compare before committing.** Offer two or three truly different directions at personality, colour, type and logo, and keep the rejected ones available. *§6. Mixed.*
12. **Finish small wholes, and test it.** Give each topic a usable result, since unfinished work loses its value and effort drops after a reward. Build evals with planted contradictions and over-agreeing owners, then measure completion with real users. *§6, §7. Mixed.*

## What we could not verify

- **Books.** We did not read Wheeler, Aaker or Kapferer in the original. Kapferer's facets come from secondary summaries, Keller from the publisher's.
- **Abstracts only.** Nunes & Drèze, Villar et al., Doyle, Hennink & Kaiser, Sarstedt et al., Sio et al., Azoulay & Kapferer, ReqElicitGym. Selected passages, not every page, were read of the other papers.
- **Replication.** We found no independent replication, or failed replication, of endowed progress, and no meta-analysis of the goal gradient.
- **Direct evidence.** We found no study of LLM-led brand interviews, of a changing progress total, or of growing visuals as motivation, and none showing that any topic is necessary.
- **Current models.** The contradiction studies used older models. Blazonry's own model needs its own test, also in languages other than English.
- **Links.** The Wheeler, Keller, Doyle and Buell & Norton pages may refuse automated requests. We read Buell & Norton in a copy hosted by Harvard Business School.
- **Adapter behaviour.** Read from the bundle and not run. Context7 could not confirm that its AG-UI pages match 1.0.6. Mastra facts come from the documentation shipped with 1.91.0.

[grill]: https://github.com/mattpocock/skills/blob/main/skills/productivity/grilling/SKILL.md
[grilldoc]: https://github.com/mattpocock/skills/blob/main/docs/productivity/grilling.md
[grillme]: https://github.com/mattpocock/skills/blob/main/docs/productivity/grill-me.md
[domain]: https://github.com/mattpocock/skills/blob/main/skills/engineering/domain-modeling/SKILL.md
[gate]: https://arxiv.org/abs/2310.11589
[bed]: https://arxiv.org/abs/2508.21184
[voi]: https://arxiv.org/abs/2601.06407
[req]: https://arxiv.org/abs/2602.18306
[llmrei]: https://arxiv.org/abs/2507.02564
[jakesch]: https://arxiv.org/abs/2302.00560
[syc]: https://arxiv.org/abs/2310.13548
[lost]: https://arxiv.org/abs/2505.06120
[sat]: https://pubmed.ncbi.nlm.nih.gov/34785096/
[villar]: https://research.google/pubs/where-am-i-a-meta-analysis-of-experiments-on-the-effects-of-progress-indicators-for-web-surveys/
[conrad]: https://pmc.ncbi.nlm.nih.gov/articles/PMC2910434
[doyle]: https://dspace.mit.edu/entities/publication/5377b306-4ecc-4687-b1f5-78cbb4a0543a
[dekleer]: https://dekleer.org/Publications/An%20Assumption-Based%20TMS.pdf
[adr]: https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions
[contradoc]: https://arxiv.org/abs/2311.09182
[ragcon]: https://arxiv.org/abs/2504.00180
[gv]: https://web.archive.org/web/2020/https://library.gv.com/the-three-hour-brand-sprint-3ccabf4b768a
[wheeler]: https://www.skillsoft.com/book/designing-brand-identity-an-essential-guide-for-the-entire-branding-team-fifth-edition-226b9b9c-38ca-4c2b-8b52-b3fe047ecae1
[keller]: https://msi.org/working-paper/building-customerbased-brand-equity-a-blueprint-for-creating-strong-brands/
[aaker]: https://newsarchive.berkeley.edu/news/berkeleyan/1996/0131/art.html
[azoulay]: https://ideas.repec.org/p/hal/journl/hal-00781544.html
[kivetz]: https://business.columbia.edu/sites/default/files-efs/pubfiles/1200/goalgradient.pdf
[nunes]: https://ideas.repec.org/a/oup/jconrs/v32y2006i4p504-512.html
[ikea]: https://www.hbs.edu/ris/Publication%20Files/11-091.pdf
[ikearep]: https://ideas.repec.org/a/now/jnljmb/107.00000039.html
[labor]: https://doi.org/10.1287/mnsc.1110.1376
[fix]: https://arxiv.org/abs/2403.11164
[tohidi]: https://www.billbuxton.com/rightDesign.pdf
[dow]: https://hci.stanford.edu/publications/2010/parallel-prototyping/ParallelPrototyping2010-submitted.pdf
[sio]: https://doi.org/10.1016/j.destud.2015.04.004
[dark]: https://arxiv.org/abs/1907.07032
[dsa]: https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32022R2065
[agstate]: https://github.com/ag-ui-protocol/ag-ui/blob/main/docs/spec/1.0/events/state.mdx
[agsnap]: https://github.com/ag-ui-protocol/ag-ui/blob/main/docs/spec/1.0/basic/patterns/snapshots.mdx
[aggen]: https://github.com/ag-ui-protocol/ag-ui/blob/main/docs/concepts/generative-ui-specs.mdx
[mastraso]: https://mastra.ai/docs/agents/structured-output
[mastragates]: https://mastra.ai/docs/evals/gates-and-verdicts

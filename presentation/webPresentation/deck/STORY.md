# Story

How a deck's story is found, shaped and written down. The worked example is `assets/example.html` ("The path to scaling is Governance").

## The spine

Before picking any archetype, write the talk as 3–5 sentences: where we started, what we found, what changed, what it means now. That is the spine; the acts are its chapters. A deck works when the room could retell it afterwards in three sentences.

Choose the mode in one line:
- **Suspense** (the default): the tension builds and the answer arrives in the middle acts.
- **Conclusion first**: for a room about to decide or short on time, such as a steering group. The title frame or the first act states the result, and the acts show why it holds. The suspense moves from "what happened" to "how".

## The default arc

Start from this arc and rename or reshape it for the topic. Every deck keeps the frame of Prologue → Acts → Epilogue.

| Beat | Job | In the example |
|---|---|---|
| Prologue | The title frame: the promise of the talk in one line. | "The path to scaling is **Governance**" |
| Who's involved | The people with a stake, and what each one needs. | Act I — The people |
| The tension | What is broken or about to break; make the room feel it. | Act II — The sprawl |
| The answer | The idea that resolves the tension, then what it means for each stakeholder. | Act III — The answer |
| The proof | How it actually works: architecture, the rule working, the rule stopping something. | Act IV — The machine |
| Epilogue | Where this goes next, then the finale. | Epilogue — Lights out |

Act names are "The" plus one noun. Two to five acts between Prologue and Epilogue.

### Arcs by occasion

| Occasion | Prologue | Acts | Epilogue |
|---|---|---|---|
| Report-out (end of an engagement) | The surprising fact or number that made the work necessary. | The situation as found → how bad it got and why → what we built or changed. | The result against the bar set at the start, and what happens next. |
| Kick-off (start of an engagement) | Why now, in the client's own words. | What we heard → the hypotheses we will test, and how. | What we need from the room and the first milestone. |
| Keynote (an idea for a wider audience) | One big claim. | One argument per act, each with one piece of evidence: a number, a story or a structure. | The claim again, now earned. |

## Pacing

- About one frame per 3–4 minutes of talk: 30 min ≈ 9 frames, 45 min ≈ 13, 60 min ≈ 17.
- Up to 6 steps per frame. A frame with nothing to build gets 0–1 steps.
- Mix densities inside every act: after a dense frame (a blueprint, a constellation, a table), give a quiet one (a quote, a single number, a split). A whole act of the same density is a bullet deck in disguise.
- Never put two list-shaped frames side by side (process, table, option grid, scorecard); a run of lists is where a talk sags.
- **Escalation**: the tension act rises, each frame a little worse or denser than the last. Everything after the climax, the resolution, takes under a quarter of the clicks.
- **Eye-trace**: the next frame's focal point lands near where the eye already is. A number lower left that cuts to a number upper right makes the room hunt.
- Propose the counts from the user's length; they confirm in the storyboard.

## Writing a frame

- **Headline**: a claim, never a topic ("No enterprise runs on one stack.", not "Platform landscape"). About 4–10 words, ending in a full stop.
- **Lit phrase**: the one phrase in the headline that carries the claim, in the act's accent. One per headline.
- **Lede**: one sentence of context under the headline, with the clause that matters in `<strong>`.
- **One thing per frame**: write what the frame says as one sentence. If the sentence needs an "and", it is two frames or one too many; the rest goes in the notes.
- **Steps**: each click is a moment that changes the meaning on screen (the number lands, the tangle forms, the run is blocked), in the order the presenter will say it. If the best a build can do is "the text appears", the archetype is wrong or the frame has no point. The visual carries the idea; text inside it is labels, not paragraphs.
- **Takeaway**: the line the frame lands on after its last step, 8–16 words, with one or two words lit. It is what the audience repeats afterwards.
- **Kicker** (optional): a small mono line above the headline naming the context ("direction of travel").
- **Accent budget**: lit words carry meaning, never decoration. One lit phrase in the headline, one or two lit words in the takeaway, nothing else lit. Light the turn of the sentence ("It happened **anyway**."), not its subject. Keep colour meaning steady across the deck: red and ember for what breaks or blocks, green for what passes, the act accent for the claim.
- **One signature effect per frame**: a moment built to make the room react (a focus zoom, a counter landing, a blocked run, a full-screen quote). Give a frame at most one, on the build the notes call the moment; a deck where every frame has an effect has none.

Story devices that work (motion is a device too: calm for explanation, a move or transition for a turn, one signature effect for the climax):
- **Tension before answer**: let the problem frames land fully before the answer appears.
- **Show it working, then show it stopping**: Run 01 passes, Run 02 is blocked (the gate archetype).
- **Repetition**: a phrase reused across frames ("There is only one path to production." → "…to the agent.").
- **Callback finale**: the closing line echoes a takeaway from earlier.
- **One quote climax**: a split frame can end on a full-screen quote card.
- **Plant and pay off**: show something early (a number below the bar, a question someone in the room asked) and settle it at least one act later. Plant once, pay off once; a plant nobody pays off is a broken promise, so cut it or pay it.
- **The question before the answer**: put the question on screen one build before the number or verdict that answers it. A frame that opens on its answer has no build left to play.
- **Withhold the change**: if a later act shows how something changed, earlier frames show it only as found.

## Interview

Ask only what you cannot read, in at most two rounds of at most four questions. Each question offers 2–4 concrete options with your recommendation first; the user can always answer in their own words. A round whose questions are all answered by the brief is skipped. Ask in the language the user writes in.

### Round A: the room (step 1, from the brief alone)

| Question | It settles | Skip when the brief |
|---|---|---|
| Who is in the room? | Audience, tone of the notes, what may be shown | Names them ("for the steering group") |
| What is the occasion? | Report-out, kick-off or keynote: the arc ([Arcs by occasion](#arcs-by-occasion)) | Says it |
| How long is the slot? | Frame count ([Pacing](#pacing)) | Says it |
| Who presents? | Names and titles on the title frame | Names them |
| Which design? | `base` or a named design (SKILL.md, Choose a design) | Names one, or there is no brand to wear |
| Which motion style? | `restrained` (as the original), `cinematic` (slow drift, banked travel, light atmosphere; the default) or `dramatic` (stronger moves, cross-zoom on acts, full atmosphere); see MOTION.md | Says it, or the user does not care: use `cinematic` |

Six candidates for four slots: ask the four the brief leaves most open and propose the rest in the storyboard.

### Round B: the arc (step 2, after the fact list)

Write every option from the fact list and cite the fact numbers it rests on. A question with no concrete options is not ready; settle it in the storyboard instead.

| Question | It settles | Options from |
|---|---|---|
| What does the room believe walking in, and what should it believe walking out? | The spine | The brief's goal and the sources' starting position |
| What is the tension: what is broken, risky or expensive? | The tension act | The two or three problems the facts name most |
| What is the answer, in one sentence? | The answer act and the finale line | The changes or results the facts record |
| Which stakeholders matter, and what does each one need? | The persona frames | The roles and teams the facts name |
| What proves it? | The proof act, the climax, a plant and payoff | The numbers and before/afters in the facts |
| What is the vision for the Epilogue? | The finale line and the last frame | The plans and next steps in the facts |
| Suspense or conclusion first? | The mode ([The spine](#the-spine)) | Suspense by default; ask only for a room about to decide |
| Is there anything that must stay out of the room? | Facts to leave off screen | The internal facts most likely to tempt |

The belief shift and the tension come first. Settle the transition style (glide or swoop; a bolder default such as whip, zoom, wipe or iris is possible, see MOTION.md) in the storyboard unless the user cares.

### When nobody can answer

Without a question tool, or when the user says they cannot answer, write the round as one message: each question with its recommended answer. Carry on with those answers and list each under `Assumed:` in the storyboard, so the approval can overturn it.

## Fact list

Build it while reading the sources, before the storyboard. Number every fact and give its origin:

```
F1  42 % of agent requests fail the first policy check.  — pilot-report.pdf p. 4 (2026-10)
F2  "We can't audit what we can't see." — CISO, kick-off notes 2026-09-12  · internal
F3  6 teams run their own agent platform.  — brief interview (user)
```

- **One fact per line**: a number, a quote, a name or a claim, with file and page, section or date. A fact the user adds in an answer gets source "brief interview".
- Mark facts that must not reach the screen as **internal** (people's performance, money, confidential data); everything else may be shown.
- Every specific in the storyboard cites its facts (`F1`, `F2+F3`). A specific with no fact is invented: mark it ⚑ and ask, or leave it out. Name gaps instead of filling them.
- The list becomes `talk.facts` in the config, one record per fact the deck uses, with its number as `id` (PRESENTING.md, Supporting facts). The presenter's Facts tab then shows each number next to its claim.

## Storyboard format

```
# <Deck title> — storyboard
Audience: … · Goal: … · Length: … min · Presenters: … · Transition: glide · Motion: cinematic
Spine: <3–5 sentences> · Mode: suspense | conclusion first
Assumed: <each interview answer you assumed rather than heard, one line each>
Facts: <the fact list, F1…Fn, below the frames>

## Prologue
01 · title · "The small line above" / **Title** · sub: "One-line promise"

## Act I — The people   (accent: violet #A98DFF)
02 · venn · Every enterprise build answers to [three groups.]   (F4, F5)
   lede: Each is accountable for something different — …
   steps: 1) three callouts: business, architects, engineers  2) the overlaps  3) "software succeeds" core
   takeaway: Satisfy only two of the three and a project doesn't half-succeed. **It stops.**
   motion: orbit-right on step 1; masked wipe-l on the core; transition: whip (a turn in the story)
   tension: ↑
   ⚑ invented: the four bullets under each group

## Epilogue — Lights out
13 · factory · The AI [Dark Factory.]  → finale: "The gate does not care who wrote it. …"
   tension: ↓ · payoff: P1 (planted at 11: the policy gate)

Tension: → ↑ ↑ ↑ → ↑ ↑ ↑ ↑ → ↑ ↓ ↓
```

`motion:` names only what departs from the style's defaults (a move, a reveal, a transition); leave it out when the default is right. `[brackets]` mark the lit phrase; `**bold**` marks lit words in a takeaway; `(F4, F5)` cites the facts a frame rests on; ⚑ lists every specific with no fact behind it. `tension` is ↑ rising, → holding or ↓ releasing; `plant`/`payoff` pair up by number. The closing `Tension:` line repeats the arrows in frame order, so the shape of the talk is visible before its contents: it should climb through the tension act and release only after the climax.

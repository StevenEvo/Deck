# Audience filter

Read this when the sources hold internal material: meeting notes, interviews, budgets, opinions about people, anything marked confidential. Putting such material on a client's screen, or in the presenter's mouth, is a failure even when the deck is otherwise perfect.

**Default: leave it out.** An internal fact is shown or said only when the user says so for that fact.

## When

1. **While building the fact list** (SKILL.md step 2): mark each fact internal or presentable.
2. **After the storyboard is approved, before any frame is written:** build the table below from every internal fact in the list, including ones the storyboard does not use yet, and get the user's answer per row.
3. **Whenever the story changes** (a new frame, a reworded claim, a remark in review): show only the rows the change adds or touches, and get those answered.
4. **Before building** (SKILL.md step 5): run the self-check below.

## What counts as internal

Any fact from internal material, or of one of these kinds whatever its source:

| Kind | Examples |
|---|---|
| **People** | a named person's mistake or doubt, who blocked what, praise or blame tied to a name, interview quotes with a name |
| **Money** | budgets, fees, day rates, overruns, savings in euros, salaries, licence costs |
| **Tensions** | conflict between teams, politics, complaints, our own frustrations with the client |
| **Confidential data** | customer names, incident details, security findings, unreleased plans, figures marked internal, anything under NDA |
| **The framing itself** | why the talk is pitched this way, what we want from the room, how we see the people in it |

Published facts, numbers the client already shared with this room, and our own method need no row.

## Three answers per fact

| Answer | On screen | In the notes |
|---|---|---|
| **Show** | yes, as written or as the agreed alternative | yes |
| **Say only** | no | the presenter may say it; the note says so plainly |
| **Leave out** (default) | no: not paraphrased, not hinted, not in a caption | no note tells the presenter to say it or hint at it |

Notes can be read aloud, glanced at from the front row, or seen when the presenter shares a screen. Background the presenter needs to *know* but never say goes on its own notes line, starting with the marker:

```html
<p>[internal — don't say] The head of planning was sceptical early on; thank the planning desk as a team.</p>
```

A left-out fact appears on no other notes line.

## The table

One row per internal fact, defaults filled in:

| # | Fact as it would appear | Fact / source | Kind | Default | Alternative |
|---|---|---|---|---|---|
| 1 | Quote "I just wanted my Tuesdays back" — Marieke, route planner | F7 · interview notes wk 2 | People | leave out | show attributed to "Route planner, Rotterdam hub" |
| 2 | The pilot overran its budget by €40k | F12 · steering minutes wk 5 | Money | leave out | say only: "took two weeks longer than planned" |
| 3 | The security team resisted the register | F15 · team journal wk 3 | Tension | leave out | none: the frame shows the change without the blame |

Then ask: "Everything above stays out unless you tell me otherwise. Per row: show, say only or leave out, as written or as the alternative?"

Prefer roles over names, ranges or ratios over amounts, and the change over the blame.

## Self-check before building

For every item below, name the fact numbers it rests on:

1. The deck title, the brand label, act names, the finale text and credits.
2. Every frame's visible text (headline, lede, labels, chart data, takeaway), its `id` and its `data-title`.
3. Every notes line that is not an `[internal — don't say]` line, and every `talk` record (facts, Q&A, prep).

Then:
- Text that rests on **no fact** is invented: rewrite it from facts, mark it ⚑, or remove it.
- Text in 1–2 that rests on an internal fact without a **show** answer goes back to the user as a new row. Wait for the answer.
- A notes line or `talk` record in 3 that rests on an internal fact without **show** or **say only** moves to a marked line or is deleted.
- Frame `id`s and `data-title`s stay neutral even for an approved fact (`early-doubts`, never `henk-blocks-it`): they travel in slide links and the audience copy.

Say in one line that the self-check is clean, or what you asked, before building.

## What ships where

| File | Carries |
|---|---|
| Presenter file (`slug.html`) | Everything: frames, notes, `talk` (facts, Q&A, prep, sources). For the presenter only. |
| Audience copy (`slug-audience.html`, `--audience`) | Frames, Q&A backup frames, frame ids and titles, deck title, brand and finale. Notes, cues, comments, `talk` and internal-licence fonts are removed. |
| PDF (`export_pdf.js`) | What the audience copy shows, as pages. |

So internal background may live only in marked notes lines and in `talk`, never in anything the audience copy carries. At hand-over, say which files may be shared and list in one line what was left out or kept to "say only".

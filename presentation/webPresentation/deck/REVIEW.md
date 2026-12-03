# Reviewing a deck

Read this at the self-check (SKILL.md step 6) and after every edit (EDIT.md step 5). It covers what `report.json` cannot measure: whether the deck is worth presenting.

Look at the contact sheets from `scripts/shoot.js`, dark and light, in this order:

1. `contact-<theme>-final.png`: each frame at its last build. Judge the deck as a whole.
2. `contact-<theme>-all.png`: every build, labelled `frame·step`. Judge each click.

Open a single screenshot only to look closer at a tile that failed below. Fix the source, rebuild, shoot again, and go through the list once more.

## The deck at a glance (final sheet)

- [ ] **Look-alike neighbours.** Two adjacent tiles share a layout and density, even with different archetypes. Change one archetype or its composition. `report.visual` flags the clearest cases as `look-alike`.
- [ ] **Nothing happened.** A tile is a sentence on a background, or a wall of text. Give it a visual that carries the idea (ARCHETYPES.md).
- [ ] **Flat acts.** Every frame in an act has the same density; the act has no breather. Alternate a dense frame with a quiet one.
- [ ] **Climax looks like the opening.** The answer or proof frame uses the same scale and density as the first frames. The peak should look like nothing before it.
- [ ] **A list in disguise.** Cards, rows or steps that are really bullets. Use a comparison, a flow or a number instead.
- [ ] **Callback missing.** The finale line does not echo an earlier takeaway, or a repeated phrase is broken (STORY.md devices).
- [ ] **Light mode as an afterthought.** A tile works in dark but looks washed out, low-contrast or patchy in light. The room may be bright.
- [ ] **Uneven world.** The finale shot shows one act far longer than the rest, or act labels that crowd each other.

## Each click (all sheet)

- [ ] **Empty click.** A build adds nothing the previous tile did not show. Merge it or give it its own idea. `report.visual` flags builds that change almost nothing as `dead-build`.
- [ ] **Out of order.** Builds reveal things in a different order from the notes and the spoken story.
- [ ] **Too much at once.** One build reveals several ideas. Split it: one idea per click (STORY.md).
- [ ] **Lit phrase on the wrong word.** The accent lands on a word that is not the claim, or a headline has no lit phrase.
- [ ] **Colour contradicts meaning.** A problem shown in the success colour, a blocked run in green, two acts in the same accent.
- [ ] **Small or crammed text.** Labels at the edge of legibility, long headlines wrapping to three lines. Shorten, split or pick another archetype. `report.layout` lists the measurable cases.
- [ ] **Zoom misses its subject.** A zoomed build crops the thing it moves in on, or lands on empty space.
- [ ] **Takeaway lands late or not at all.** The last build of a frame lacks its takeaway line, or it appears before the idea it sums up.

## Before handover

- [ ] Every ⚑ still unconfirmed is listed for the user.
- [ ] No tile shows internal material the user has not cleared for this audience.
- [ ] You would present every tile to a client as it is. If not, change it first.

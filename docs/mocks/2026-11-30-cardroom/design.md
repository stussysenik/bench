# Bench / card studio — mock

Date: 2026-11-30. Status: proposal, awaiting owner yes. Not production.

## The ask

A shell that solves two problems in one surface:

- Students bring the material: images, PDFs, scans, notes.
- Cards are built playfully, additively, at any level of difficulty.

Target chosen: web app, desktop first. The workbench needs a wide card and a
source list beside it; mobile is a stacked variant, not the primary surface.

## The interpretation of "constrained todo"

The budget is printed into the surface, not explained in a dialog. Three counts
are visible at all times as small filled squares in the masthead:

- **6 source slots** per deck. The seventh source has nowhere to go. Remove one
  to make room.
- **12 card slots** per deck. The thirteenth card has nowhere to go.
- **3 level rungs** per card. Recall, Use, Teach. There is no fourth rung.

This is the same device as the annual calendar's three keepers per week: a
finite capacity the user can see and feel, so curation is a real act rather
than an instruction.

## Context building — left rail

A drop target and an explicit Add source button feed the list. Each source row
carries its type, name, page or region count, and fragment count. Expanding a
row exposes fragments; clicking a fragment pins it to the current card as its
face. The source-to-card link stays visible in the card's attribution line.

## Card building — workbench

The card starts nearly empty and grows by addition. Four pieces — Prompt, Face,
Answer, Clue — are added one at a time from the tabs below the card. Each added
piece appears as a block in a strip under the tabs and can be taken back off.
The card flips to its back face to read answer and clue.

The level ladder is the second additive axis. Recall, Use and Teach are rungs
on one card, not separate decks. A card with all three rungs serves a beginner
and an advanced student from the same source. Export is named as a noun in the
status bar; no fake success is claimed.

## Proportion deviation

House default is 60/30/10 (work / controls / state). This surface runs roughly
**64 / 22 / 14**: 64% workbench, 22% context rail, 14% deck rail. The deck rail
needs 200px for a 3 by 4 slot grid plus the rung counts; a literal 10% at
1440px would be 144px and the slots would stop being readable. The workbench
gets the difference, and the card within it is the dominant element.

## Visual system

- Inter, weights 400/500/600. Sentence case throughout. No all-caps chrome.
- Pure alpha black on white: 92% prompt and primary, 64% supporting, 56%
  dense metadata, 44% quiet labels, 10% hairlines, 18% strong border, 5% hover,
  9% selected. No accent colour.
- 6px radii, 1px hairlines, 8px rhythm, 1px focus ring at 2px offset.
- One 1.5px stroke icon family, monochrome ink. No emoji.
- Entrance of a new block is a 170ms translate and opacity snap. Flip is 240ms.
  Both are removed under `prefers-reduced-motion`.
- Dark canvas is not part of this mock. Light is the base.

## Honest empty and full states

- Empty card: dashed placeholders where prompt, answer and clue would sit.
- Full budgets: Add source disables with the reason "Remove one source to make
  room"; a fourth rung click is a no-op; a filled slot reuses the existing card.
- Face can be replaced by clicking any fragment in an expanded source.

## Verification

- Captured from the real rendered surface in Chrome: `shot.png` at 1440 by 800,
  `mobile.png` at a true 390 by 844 viewport through a 390px iframe harness.
- `mock.html#selftest` runs 17 interaction assertions in the page and reports
  them in `#verify`: source cap, additive blocks, rung cap, flip, slot fill,
  slot idempotence, fragment pinning and horizontal overflow.
- Command used: `google-chrome --headless --dump-dom …#selftest`. Result:
  `PASSED — 17 assertions`, zero failures.
- Both screenshots were inspected after capture. The first pass found the drop
  subline running inline with its label and a clipped mobile fragment row; both
  were repaired and recaptured.

## Not built

No ingestion pipeline, no PDF parsing, no extraction model, no Anki export, no
persistence. The drop target is a click target in the mock. Those are the next
surface after the owner says yes to this one.

## Proposed structure

Observed layout at session start: empty directory. Proposed and used here:
root keeps `JOURNAL.md` and later a README; each proposal lives in
`docs/mocks/<YYYY-MM-DD>-<slug>/` with `mock.html`, `design.md`, `shot.png` and
`mobile.png`. Production source folders are deliberately undecided until the
owner approves a stack.

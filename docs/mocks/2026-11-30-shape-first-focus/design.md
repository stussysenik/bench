# Bench / shape-first focus — mock

Date: 2026-11-30. Status: proposal, awaiting owner yes. Not production.

## The ask

Same product, reframed around the engine thesis. The end shape of a card — its
fields, its voice, its character budgets, its level rungs — exists before or
during processing, and generation works toward that shape.

The user sets the shape. The user then watches one necessary text at a time come
out of it.

## The shape bar

The top constraint bar is the product. It declares the end shape before intake:

- Four fields — Prompt, Face, Answer, Clue — each with a character budget from 8
  to 400 and an optional/required flag.
- Voice segment — Question, Noun, Command. One voice, one text.
- Rungs — Recall, Use, Teach, capped at three.

The shape is set before any source is read, so the budgets are commitments, not
guesses.

## Focus

The center is one text at a time:

- Label is Prompt until revealed, then Answer. One text, one label.
- The text is sized for a real card, not a list.
- Source attribution sits under the text.
- Actions: Reveal answer, Shape card.

Reveal swaps label and text without ever showing answer inline. Going back
restores the prompt. Shape card moves the focus text into the deck budget and
queues it; the shaped count feeds the flow rail.

## Flow rail

Right rail keeps the three budgets visible: sources, cards, rungs. Source budget
is a bar, card budget is a slot grid, rungs are named.

## Proportion

Same house default of 60/30/10 (work / controls / state) carried into a three
region layout: material rail, focus, flow rail.

## Visual system

Same token set as the cardroom mock: Inter, sentence case, pure alpha black on
white, hairline borders, 6px radius, 1.5px stroke monochrome icons, reduced motion
honored.

## Honest states

- Shape not set: no card text exists. The mock presumes a preset shape and zero
  shaped cards; the denied path is the honest empty state the engine enforces.
- Voice change rewrites the single text. Rung changes revalidate the ladder.

## Verification

- Captured from the real rendered surface in Chrome: `shot.png` at 1440 by 800,
  `mobile.png` at a true 390 by 844 viewport through the iframe harness.
- `mock.html#selftest` runs the shape, voice, fragment, reveal, rung and budget
  assertions and reports PASSED with zero failures.
- First pass found character budget inputs at 30px wide clipping typed values;
  widened to 38px and recaptured both screenshots.

## Not built

No ingestion, extraction, generation, persistence. In-page state only.

## Proposed structure

Unchanged from the cardroom mock: production folders stay undecided until the
owner approves a stack.

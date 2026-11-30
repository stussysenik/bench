# Journal

## 2026-11-30

- Opened the repo empty; first change is this mock and its journal.
- Built `docs/mocks/2026-11-30-cardroom/mock.html`: a web shell with context
  intake on the left, additive card workbench in the middle, deck budget on
  the right.
- Carried the constrained-todo idea forward as three visible finite budgets:
  6 sources, 12 card slots, 3 level rungs per card.
- Verified in real Chrome at 1440 by 800 and a true 390 by 844 viewport; the
  in-page self-test passes 17 assertions with zero failures.
- Design record: `docs/mocks/2026-11-30-cardroom/design.md`. Awaiting owner
  review before any production code.
- Owner accepted the mock and set the thesis for the engine: the end shape of
  a card — its prompt, its voice, its text — exists before or during processing,
  and generation works toward that shape. The user sees only the one text that
  is necessary, never the machinery that produced it.
- Consequence for the engine: `shape` is a first-class, customizable record.
  Sources and fragments are inputs; cards are projections of a chosen shape.
  Generation is a provider behind a boundary so real AI can replace the local
  deterministic provider without touching the model or the surface.
- Production folders are not created yet. A fresh structure yes is needed for
  new top-level folders, per the structure gate.

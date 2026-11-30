# Bench

A shape-first card engine for turning student material into Anki cards.

The end shape of a card — its prompt, voice, text budget and level rungs — is a
record that exists before any source is processed. Generation projects source
fragments through that shape and rejects output that breaks it. The user sees
one necessary text at a time, never the machinery behind it.

The accepted proposal is in `docs/mocks/2026-11-30-cardroom/`.

## Run

| Command | Surface |
| --- | --- |
| `npm run dev` | API on http://localhost:4123 |
| `npm test` | Engine tests |
| `npm run typecheck` | Strict TypeScript |

Runtime has no dependencies. `@types/node` is dev-only. The database is
Node's built-in `node:sqlite`; set `BENCH_DB` to choose the file, default
`/tmp/bench.sqlite`.

## Shape first

A shape is created or customized before sources are read. It declares fields,
a voice, a character budget per field, and the rungs a card may carry. Cards
cannot exist without one.

## API

| Route | Purpose |
| --- | --- |
| `GET /health` | Readiness |
| `GET, POST /shapes` | Define the end form of a card |
| `GET, POST /sources` | Intake files and notes |
| `GET, POST /sources/:id/fragments` | Attach extracted chunks with provenance |
| `POST /generations` | Project fragments through a shape |
| `GET /cards` | List produced cards |
| `GET /cards/:id` | One card |
| `GET /cards/:id/text` | The one necessary text |

## Extension

`registerProvider(name, provider)` adds a generation provider. The local
deterministic provider ships first; an AI provider can replace it without
changing the schema or the surface.

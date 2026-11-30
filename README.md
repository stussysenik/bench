# Bench

A shape-first card engine for turning student material into Anki cards.

The end shape of a card — its prompt, voice, text budget and level rungs — is a
record that exists before any source is processed. Generation projects source
fragments through that shape and rejects output that breaks it. The user sees
one necessary text at a time, never the machinery behind it.

Mock proposals live in `docs/mocks/<YYYY-MM-DD>-<slug>/`.

## Run

pnpm + Turborepo monorepo.

| Command | Surface |
| --- | --- |
| `pnpm dev` | API on http://localhost:4123, web mock on http://localhost:4124 |
| `pnpm dev:api` | API only |
| `pnpm dev:web` | Web mock only |
| `pnpm test` | Engine, store and API tests |
| `pnpm typecheck` | Strict TypeScript across packages |
| `pnpm db:generate` | Drizzle migration generation |

Turbo tasks: `build`, `test`, `typecheck`, `dev` (persistent).

API runtime: Hono (`apps/api`), port 4123, env `PORT`, default `4123`. Database:
Drizzle + Turso/libSQL, local default `file:/tmp/bench.sqlite`, hosted via
`TURSO_DATABASE_URL` + `TURSO_AUTH_TOKEN`. Migrations in `packages/db/migrations`.

Web mock runtime: `apps/web`, port 4124, env `PORT`, default `4124`.

## Shape first

A shape is created or customized before sources are read. It declares fields,
a voice, a character budget per field, and the rungs a card may carry. Cards
cannot exist without one.

## Layout

- `packages/core` — shape validation, focus, generation, provider boundary.
- `packages/db` — Drizzle schema, libSQL store, migrations.
- `apps/api` — Hono surface.
- `apps/web` — static mock server and mock page.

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

import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { BUILTIN_SHAPE, validateShape, type Shape } from './shape.ts';

export interface Source {
  id: string;
  type: string;
  name: string;
  meta: string;
  createdAt: string;
}

export interface Fragment {
  id: string;
  sourceId: string;
  body: string;
  region: string;
  ord: number;
}

export interface Card {
  id: string;
  shapeId: string;
  fields: Record<string, string>;
  rungs: string[];
  fragmentId: string | null;
  state: string;
  createdAt: string;
}

export interface Generation {
  id: string;
  shapeId: string;
  provider: string;
  status: string;
  produced: number;
  rejected: number;
  createdAt: string;
}

interface ShapeRow {
  id: string;
  name: string;
  voice: string;
  fields: string;
  rungs: string;
  max_rungs: number;
}

interface SourceRow {
  id: string;
  type: string;
  name: string;
  meta: string;
  created_at: string;
}

interface FragmentRow {
  id: string;
  source_id: string;
  body: string;
  region: string;
  ord: number;
}

interface CardRow {
  id: string;
  shape_id: string;
  fields: string;
  rungs: string;
  fragment_id: string | null;
  state: string;
  created_at: string;
}

interface GenerationRow {
  id: string;
  shape_id: string;
  provider: string;
  status: string;
  produced: number;
  rejected: number;
  created_at: string;
}

export type Db = DatabaseSync;

export function newId(): string {
  return randomUUID().slice(0, 12);
}

export function openDb(path: string): Db {
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS shapes (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      voice TEXT NOT NULL,
      fields TEXT NOT NULL,
      rungs TEXT NOT NULL,
      max_rungs INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sources (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      name TEXT NOT NULL,
      meta TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS fragments (
      id TEXT PRIMARY KEY,
      source_id TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      region TEXT NOT NULL DEFAULT '',
      ord INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS cards (
      id TEXT PRIMARY KEY,
      shape_id TEXT NOT NULL REFERENCES shapes(id),
      fields TEXT NOT NULL,
      rungs TEXT NOT NULL,
      fragment_id TEXT REFERENCES fragments(id),
      state TEXT NOT NULL DEFAULT 'draft',
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS generations (
      id TEXT PRIMARY KEY,
      shape_id TEXT NOT NULL REFERENCES shapes(id),
      provider TEXT NOT NULL,
      status TEXT NOT NULL,
      produced INTEGER NOT NULL,
      rejected INTEGER NOT NULL,
      created_at TEXT NOT NULL
    )
  `);
  db.prepare(`
    INSERT OR IGNORE INTO shapes (id, name, voice, fields, rungs, max_rungs)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    BUILTIN_SHAPE.id,
    BUILTIN_SHAPE.name,
    BUILTIN_SHAPE.voice,
    JSON.stringify(BUILTIN_SHAPE.fields),
    JSON.stringify(BUILTIN_SHAPE.rungs),
    BUILTIN_SHAPE.maxRungs
  );
  return db;
}

function toShape(row: ShapeRow): Shape {
  return validateShape({
    id: row.id,
    name: row.name,
    voice: row.voice,
    fields: JSON.parse(row.fields) as unknown,
    rungs: JSON.parse(row.rungs) as unknown,
    maxRungs: row.max_rungs
  });
}

function toSource(row: SourceRow): Source {
  return { id: row.id, type: row.type, name: row.name, meta: row.meta, createdAt: row.created_at };
}

function toFragment(row: FragmentRow): Fragment {
  return { id: row.id, sourceId: row.source_id, body: row.body, region: row.region, ord: row.ord };
}

function toCard(row: CardRow): Card {
  return {
    id: row.id,
    shapeId: row.shape_id,
    fields: JSON.parse(row.fields) as Record<string, string>,
    rungs: JSON.parse(row.rungs) as string[],
    fragmentId: row.fragment_id,
    state: row.state,
    createdAt: row.created_at
  };
}

function toGeneration(row: GenerationRow): Generation {
  return {
    id: row.id,
    shapeId: row.shape_id,
    provider: row.provider,
    status: row.status,
    produced: row.produced,
    rejected: row.rejected,
    createdAt: row.created_at
  };
}

export function insertShape(db: Db, input: unknown): Shape {
  const shape = validateShape(input);
  db.prepare(`
    INSERT INTO shapes (id, name, voice, fields, rungs, max_rungs)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(shape.id, shape.name, shape.voice, JSON.stringify(shape.fields), JSON.stringify(shape.rungs), shape.maxRungs);
  return shape;
}

export function getShape(db: Db, id: string): Shape | null {
  const row = db.prepare('SELECT * FROM shapes WHERE id = ?').get(id) as ShapeRow | undefined;
  return row ? toShape(row) : null;
}

export function listShapes(db: Db): Shape[] {
  return (db.prepare('SELECT * FROM shapes ORDER BY id').all() as unknown as ShapeRow[]).map(toShape);
}

export function insertSource(db: Db, input: { type: string; name: string; meta: string }): Source {
  const types = ['pdf', 'image', 'scan', 'note'];
  if (!types.includes(input.type)) throw new Error('source type must be pdf, image, scan or note');
  if (!input.name?.trim() || input.name.length > 120) throw new Error('source name must be 1 to 120 characters');
  const source: Source = {
    id: newId(),
    type: input.type,
    name: input.name.trim(),
    meta: input.meta ?? '',
    createdAt: new Date().toISOString()
  };
  db.prepare('INSERT INTO sources (id, type, name, meta, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(source.id, source.type, source.name, source.meta, source.createdAt);
  return source;
}

export function getSource(db: Db, id: string): Source | null {
  const row = db.prepare('SELECT * FROM sources WHERE id = ?').get(id) as SourceRow | undefined;
  return row ? toSource(row) : null;
}

export function listSources(db: Db): Source[] {
  return (db.prepare('SELECT * FROM sources ORDER BY created_at, id').all() as unknown as SourceRow[]).map(toSource);
}

export function insertFragment(db: Db, input: { sourceId: string; body: string; region: string }): Fragment {
  if (!getSource(db, input.sourceId)) throw new Error('source does not exist');
  if (!input.body?.trim() || input.body.length > 4000) throw new Error('fragment body must be 1 to 4000 characters');
  const next = db.prepare('SELECT COALESCE(MAX(ord), -1) + 1 AS ord FROM fragments WHERE source_id = ?')
    .get(input.sourceId) as { ord: number };
  const fragment: Fragment = {
    id: newId(),
    sourceId: input.sourceId,
    body: input.body.trim(),
    region: (input.region ?? '').trim(),
    ord: next.ord
  };
  db.prepare('INSERT INTO fragments (id, source_id, body, region, ord) VALUES (?, ?, ?, ?, ?)')
    .run(fragment.id, fragment.sourceId, fragment.body, fragment.region, fragment.ord);
  return fragment;
}

export function listFragments(db: Db, sourceId?: string): Fragment[] {
  const rows = sourceId
    ? db.prepare('SELECT * FROM fragments WHERE source_id = ? ORDER BY ord').all(sourceId) as unknown as FragmentRow[]
    : db.prepare('SELECT * FROM fragments ORDER BY source_id, ord').all() as unknown as FragmentRow[];
  return rows.map(toFragment);
}

export function insertCard(db: Db, input: {
  shapeId: string;
  fields: Record<string, string>;
  rungs: string[];
  fragmentId: string | null;
  state: string;
}): Card {
  if (!getShape(db, input.shapeId)) throw new Error('shape does not exist');
  const card: Card = {
    id: newId(),
    shapeId: input.shapeId,
    fields: input.fields,
    rungs: input.rungs,
    fragmentId: input.fragmentId,
    state: input.state,
    createdAt: new Date().toISOString()
  };
  db.prepare(`
    INSERT INTO cards (id, shape_id, fields, rungs, fragment_id, state, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(card.id, card.shapeId, JSON.stringify(card.fields), JSON.stringify(card.rungs), card.fragmentId, card.state, card.createdAt);
  return card;
}

export function getCard(db: Db, id: string): Card | null {
  const row = db.prepare('SELECT * FROM cards WHERE id = ?').get(id) as CardRow | undefined;
  return row ? toCard(row) : null;
}

export function listCards(db: Db, shapeId?: string): Card[] {
  const rows = shapeId
    ? db.prepare('SELECT * FROM cards WHERE shape_id = ? ORDER BY created_at, id').all(shapeId) as unknown as CardRow[]
    : db.prepare('SELECT * FROM cards ORDER BY created_at, id').all() as unknown as CardRow[];
  return rows.map(toCard);
}

export function insertGeneration(db: Db, input: {
  shapeId: string;
  provider: string;
  status: string;
  produced: number;
  rejected: number;
}): Generation {
  const generation: Generation = {
    id: newId(),
    shapeId: input.shapeId,
    provider: input.provider,
    status: input.status,
    produced: input.produced,
    rejected: input.rejected,
    createdAt: new Date().toISOString()
  };
  db.prepare(`
    INSERT INTO generations (id, shape_id, provider, status, produced, rejected, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(generation.id, generation.shapeId, generation.provider, generation.status,
    generation.produced, generation.rejected, generation.createdAt);
  return generation;
}

export function getGeneration(db: Db, id: string): Generation | null {
  const row = db.prepare('SELECT * FROM generations WHERE id = ?').get(id) as GenerationRow | undefined;
  return row ? toGeneration(row) : null;
}

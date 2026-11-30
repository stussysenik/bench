import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import {
  getShape,
  insertCard,
  insertFragment,
  insertShape,
  insertSource,
  listFragments,
  listShapes,
  openDb,
  type Db
} from '../src/db.ts';
import { BUILTIN_SHAPE, focus, ShapeError, validateShape } from '../src/shape.ts';
import { generate, registerProvider, type Provider } from '../src/generate.ts';
import { createApp } from '../src/http.ts';

function fresh(): Db {
  return openDb(':memory:');
}

function seed(db: Db): void {
  const source = insertSource(db, { type: 'pdf', name: 'lecture-04.pdf', meta: '8 pages' });
  insertFragment(db, { sourceId: source.id, body: 'Haemoglobin carries oxygen', region: 'p8' });
  insertFragment(db, { sourceId: source.id, body: 'Iron binds oxygen', region: 'p9' });
}

test('builtin shape is seeded before any source exists', t => {
  const db = fresh();
  t.after(() => db.close());
  const shapes = listShapes(db);
  assert.equal(shapes.length, 1);
  assert.equal(shapes[0]?.id, 'default');
  assert.equal(shapes[0]?.voice, 'question');
  assert.equal(shapes[0]?.maxRungs, 3);
});

test('custom shape is storable and validated', t => {
  const db = fresh();
  t.after(() => db.close());
  const custom = validateShape({
    id: 'term-first',
    name: 'Term first',
    voice: 'noun',
    fields: [
      { kind: 'prompt', label: 'Term', required: true, maxChars: 40 },
      { kind: 'answer', label: 'Definition', required: true, maxChars: 80 }
    ],
    rungs: ['Know', 'Use'],
    maxRungs: 2
  });
  insertShape(db, custom);
  assert.deepEqual(getShape(db, 'term-first'), custom);
  assert.equal(listShapes(db).length, 2);
});

test('shape validation rejects duplicate fields, over-cap rungs and no prompt', t => {
  const db = fresh();
  t.after(() => db.close());
  assert.throws(() => validateShape({
    ...BUILTIN_SHAPE,
    fields: [BUILTIN_SHAPE.fields[0], BUILTIN_SHAPE.fields[0], BUILTIN_SHAPE.fields[2]]
  }), ShapeError);
  assert.throws(() => validateShape({ ...BUILTIN_SHAPE, maxRungs: 4 }), ShapeError);
  assert.throws(() => validateShape({
    ...BUILTIN_SHAPE,
    fields: BUILTIN_SHAPE.fields.filter(f => f.kind !== 'prompt')
  }), ShapeError);
});

test('sources keep fragments with provenance and ordinal', t => {
  const db = fresh();
  t.after(() => db.close());
  seed(db);
  const fragments = listFragments(db);
  assert.equal(fragments.length, 2);
  assert.equal(fragments[0]?.region, 'p8');
  assert.equal(fragments[1]?.ord, 1);
  assert.equal(getShape(db, fragments[0]?.sourceId ?? ''), null);
});

test('a card cannot exist without a shape', t => {
  const db = fresh();
  t.after(() => db.close());
  assert.throws(() => insertCard(db, {
    shapeId: 'missing',
    fields: {},
    rungs: [],
    fragmentId: null,
    state: 'draft'
  }));
});

test('generation projects fragments through the shape and keeps provenance', t => {
  const db = fresh();
  t.after(() => db.close());
  seed(db);
  const result = generate(db, { shapeId: 'default' });
  assert.equal(result.cards.length, 2);
  assert.equal(result.rejected, 0);
  assert.equal(result.generation.produced, 2);
  const card = result.cards[0];
  assert.ok(card);
  assert.equal(card.shapeId, 'default');
  assert.equal(card.state, 'ready');
  assert.ok(card.fragmentId);
  assert.equal(card.fields.answer, 'Haemoglobin carries oxygen');
  assert.match(card.fields.prompt ?? '', /\?$/);
  assert.deepEqual(card.rungs, ['Recall', 'Use']);
});

test('the shape gate rejects text that exceeds its budget', t => {
  const db = fresh();
  t.after(() => db.close());
  insertShape(db, validateShape({
    ...BUILTIN_SHAPE,
    id: 'narrow',
    name: 'Narrow',
    fields: BUILTIN_SHAPE.fields.map(f => f.kind === 'answer' ? { ...f, maxChars: 8 } : f)
  }));
  seed(db);
  const result = generate(db, { shapeId: 'narrow' });
  assert.equal(result.cards.length, 0);
  assert.equal(result.rejected, 2);
  assert.equal(result.generation.status, 'empty');
});

test('a provider can be registered for ai without touching the model', t => {
  const db = fresh();
  t.after(() => db.close());
  seed(db);
  const provider: Provider = { name: 'remote', produce: () => [] };
  registerProvider('remote', provider);
  const result = generate(db, { shapeId: 'default', provider: 'remote' });
  assert.equal(result.generation.provider, 'remote');
  assert.equal(result.cards.length, 0);
});

test('focus returns the one necessary text', t => {
  const db = fresh();
  t.after(() => db.close());
  assert.deepEqual(
    focus(BUILTIN_SHAPE, { prompt: 'What carries oxygen?', answer: 'Haemoglobin' }),
    { field: 'prompt', text: 'What carries oxygen?' }
  );
});

test('http surface seeds, generates and serves one text', async t => {
  const db = fresh();
  const server: Server = createApp(db);
  t.after(async () => {
    await new Promise<void>(resolve => server.close(() => resolve()));
    db.close();
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const base = `http://127.0.0.1:${address.port}`;

  type Json = Record<string, unknown>;
  const call = async (path: string, method = 'GET', body?: unknown): Promise<{ status: number; json: Json }> => {
    const res = await fetch(base + path, {
      method,
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    return { status: res.status, json: await res.json() as Json };
  };

  const health = await call('/health');
  assert.equal(health.status, 200);
  assert.equal(health.json.ok, true);

  const source = await call('/sources', 'POST', { type: 'pdf', name: 'lecture-04.pdf', meta: '8 pages' });
  assert.equal(source.status, 201);
  const sourceId = String(source.json.id);

  const fragment = await call(`/sources/${sourceId}/fragments`, 'POST', {
    body: 'Haemoglobin carries oxygen',
    region: 'p8'
  });
  assert.equal(fragment.status, 201);

  const run = await call('/generations', 'POST', { shapeId: 'default' });
  assert.equal(run.status, 201);
  const cards = run.json.cards as Array<Record<string, unknown>>;
  assert.equal(cards.length, 1);

  const listed = await call('/cards');
  assert.equal((listed.json as unknown as unknown[]).length, 1);

  const focused = await call(`/cards/${String(cards[0]?.id)}/text`);
  assert.equal(focused.status, 200);
  assert.equal(focused.json.field, 'prompt');
  assert.equal(focused.json.text, 'What does the source state about p8?');

  const bad = await call('/shapes', 'POST', { ...BUILTIN_SHAPE, maxRungs: 9 });
  assert.equal(bad.status, 400);
});

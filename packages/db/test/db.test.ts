import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../src/index.ts';
import { BUILTIN_SHAPE, focus } from '@bench/core/shape';
import { generate } from '@bench/core/generate';

test('migrated libsql store seeds the shape before any input', async t => {
  const store = await openStore('file::memory:');
  t.after(() => {});
  const shapes = await store.listShapes();
  assert.equal(shapes.length, 1);
  assert.equal(shapes[0]?.id, BUILTIN_SHAPE.id);
});

test('custom shape persists through drizzle', async () => {
  const store = await openStore('file::memory:');
  const shape = await store.insertShape({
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
  assert.deepEqual(await store.getShape('term-first'), shape);
  assert.equal((await store.listShapes()).length, 2);
});

test('sources keep fragments with provenance and ordinal', async () => {
  const store = await openStore('file::memory:');
  const source = await store.insertSource({ type: 'pdf', name: 'lecture-04.pdf', meta: '8 pages' });
  const first = await store.insertFragment({ sourceId: source.id, body: 'Haemoglobin carries oxygen', region: 'p8' });
  const second = await store.insertFragment({ sourceId: source.id, body: 'Iron binds oxygen', region: 'p9' });
  assert.equal(first.ord, 0);
  assert.equal(second.ord, 1);
  const fragments = await store.listFragments(source.id);
  assert.equal(fragments.length, 2);
  assert.equal(fragments[1]?.sourceId, source.id);
});

test('a card cannot exist without a shape', async () => {
  const store = await openStore('file::memory:');
  await assert.rejects(() => store.insertCard({
    shapeId: 'missing',
    fields: {},
    rungs: [],
    fragmentId: null,
    state: 'draft'
  }));
});

test('generation writes shape-bound cards and one-text focus works', async () => {
  const store = await openStore('file::memory:');
  const source = await store.insertSource({ type: 'scan', name: 'textbook p112', meta: '1 page' });
  await store.insertFragment({ sourceId: source.id, body: 'Haemoglobin carries oxygen', region: 'p112' });
  const result = await generate(store, { shapeId: 'default' });
  assert.equal(result.cards.length, 1);
  assert.equal(result.rejected, 0);
  const card = await store.getCard(result.cards[0]?.id ?? '');
  assert.ok(card);
  assert.equal(card.shapeId, 'default');
  assert.ok(card.fragmentId);
  const shape = await store.getShape(card.shapeId);
  assert.ok(shape);
  assert.deepEqual(focus(shape, card.fields), {
    field: 'prompt',
    text: 'What does the source state about p112?'
  });
});

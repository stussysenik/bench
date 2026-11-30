import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '@bench/db/store';
import { BUILTIN_SHAPE } from '@bench/core/shape';
import { createApp } from '../src/index.ts';

test('hono surface runs the full shape-first loop', async () => {
  const store = await openStore('file::memory:');
  const app = createApp(store);

  const call = async (path: string, method = 'GET', payload?: unknown) => {
    const response = await app.request(path, {
      method,
      headers: payload === undefined ? undefined : { 'content-type': 'application/json' },
      body: payload === undefined ? undefined : JSON.stringify(payload)
    });
    return { status: response.status, json: await response.json() as Record<string, unknown> };
  };

  const health = await call('/health');
  assert.equal(health.status, 200);
  assert.equal(health.json.ok, true);

  const shapes = await call('/shapes');
  assert.equal((shapes.json as unknown as unknown[]).length, 1);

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
  const cards = run.json.cards as unknown as Array<Record<string, unknown>>;
  assert.equal(cards.length, 1);

  const focused = await call(`/cards/${String(cards[0]?.id)}/text`);
  assert.equal(focused.status, 200);
  assert.equal(focused.json.field, 'prompt');
  assert.equal(focused.json.text, 'What does the source state about p8?');

  const rejected = await call('/shapes', 'POST', { ...BUILTIN_SHAPE, maxRungs: 9 });
  assert.equal(rejected.status, 400);
});

import { pathToFileURL } from 'node:url';
import { Hono } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { serve } from '@hono/node-server';
import { focus, ShapeError } from '@bench/core/shape';
import { generate, getProvider } from '@bench/core/generate';
import { openStore, type Store } from '@bench/db/store';

export class HttpError extends Error {
  status: ContentfulStatusCode;
  constructor(status: ContentfulStatusCode, message: string) {
    super(message);
    this.status = status;
    this.name = 'HttpError';
  }
}

function text(value: unknown, name: string): string {
  if (typeof value !== 'string') throw new HttpError(400, `${name} must be text`);
  return value;
}

async function body(c: { req: { json(): Promise<unknown> } }): Promise<Record<string, unknown>> {
  const value: unknown = await c.req.json();
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new HttpError(400, 'body must be an object');
  }
  return value as Record<string, unknown>;
}

export function createApp(store: Store): Hono {
  const app = new Hono();

  app.onError((error, c) => {
    const status = error instanceof HttpError
      ? error.status
      : error instanceof ShapeError ? 400 : 500;
    return c.json({ error: error.message }, status);
  });

  app.get('/health', async c => c.json({ ok: true, shapes: (await store.listShapes()).length }));

  app.get('/shapes', async c => c.json(await store.listShapes()));
  app.post('/shapes', async c => {
    const shape = await store.insertShape(await body(c));
    return c.json(shape, 201);
  });
  app.get('/shapes/:id', async c => {
    const shape = await store.getShape(c.req.param('id'));
    return shape ? c.json(shape) : c.json({ error: 'shape not found' }, 404);
  });

  app.get('/sources', async c => c.json(await store.listSources()));
  app.post('/sources', async c => {
    const input = await body(c);
    const source = await store.insertSource({
      type: text(input.type, 'type'),
      name: text(input.name, 'name'),
      meta: input.meta === undefined ? '' : text(input.meta, 'meta')
    });
    return c.json(source, 201);
  });
  app.get('/sources/:id/fragments', async c => c.json(await store.listFragments(c.req.param('id'))));
  app.post('/sources/:id/fragments', async c => {
    const input = await body(c);
    const fragment = await store.insertFragment({
      sourceId: c.req.param('id'),
      body: text(input.body, 'body'),
      region: input.region === undefined ? '' : text(input.region, 'region')
    });
    return c.json(fragment, 201);
  });

  app.post('/generations', async c => {
    const input = await body(c);
    const provider = input.provider === undefined ? 'local' : text(input.provider, 'provider');
    getProvider(provider);
    const result = await generate(store, {
      shapeId: text(input.shapeId, 'shapeId'),
      sourceId: input.sourceId === undefined ? undefined : text(input.sourceId, 'sourceId'),
      provider
    });
    return c.json(result, 201);
  });
  app.get('/generations/:id', async c => {
    const generation = await store.getGeneration(c.req.param('id'));
    return generation ? c.json(generation) : c.json({ error: 'generation not found' }, 404);
  });

  app.get('/cards', async c => {
    const shapeId = c.req.query('shapeId');
    return c.json(await store.listCards(shapeId));
  });
  app.get('/cards/:id/text', async c => {
    const card = await store.getCard(c.req.param('id'));
    if (!card) return c.json({ error: 'card not found' }, 404);
    const shape = await store.getShape(card.shapeId);
    if (!shape) return c.json({ error: 'shape not found' }, 404);
    return c.json(focus(shape, card.fields));
  });
  app.get('/cards/:id', async c => {
    const card = await store.getCard(c.req.param('id'));
    return card ? c.json(card) : c.json({ error: 'card not found' }, 404);
  });

  return app;
}

const invoked = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invoked) {
  const url = process.env.TURSO_DATABASE_URL ?? 'file:/tmp/bench.sqlite';
  const store = await openStore(url, process.env.TURSO_AUTH_TOKEN);
  const port = Number(process.env.PORT ?? 4123);
  serve({ fetch: createApp(store).fetch, port }, () => console.log(`bench api listening on ${port}`));
}

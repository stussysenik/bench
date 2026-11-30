import { createServer, type IncomingMessage, type ServerResponse, type Server } from 'node:http';
import { pathToFileURL } from 'node:url';
import {
  getCard,
  getGeneration,
  getShape,
  getSource,
  insertFragment,
  insertShape,
  insertSource,
  listCards,
  listFragments,
  listShapes,
  listSources,
  openDb,
  type Db
} from './db.ts';
import { ShapeError, focus } from './shape.ts';
import { generate, getProvider } from './generate.ts';

export const PORT = Number(process.env.PORT ?? 4123);

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = 'HttpError';
  }
}

function send(res: ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(payload) });
  res.end(payload);
}

async function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  let raw = '';
  for await (const chunk of req) {
    raw += String(chunk);
    if (raw.length > 1_000_000) throw new HttpError(413, 'body too large');
  }
  if (!raw) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    throw new HttpError(400, 'body must be valid json');
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new HttpError(400, 'body must be an object');
  }
  return parsed as Record<string, unknown>;
}

function text(value: unknown, name: string): string {
  if (typeof value !== 'string') throw new HttpError(400, `${name} must be text`);
  return value;
}

function idPart(value: string | undefined): string {
  if (!value) throw new HttpError(404, 'not found');
  return value;
}

export function createApp(db: Db): Server {
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      const parts = url.pathname.split('/').filter(Boolean);
      const method = req.method ?? 'GET';

      if (method === 'GET' && url.pathname === '/health') {
        send(res, 200, { ok: true, shapes: listShapes(db).length });
        return;
      }

      if (url.pathname === '/shapes' && method === 'GET') {
        send(res, 200, listShapes(db));
        return;
      }
      if (url.pathname === '/shapes' && method === 'POST') {
        const shape = insertShape(db, await readBody(req));
        send(res, 201, shape);
        return;
      }
      if (parts[0] === 'shapes' && parts.length === 2 && method === 'GET') {
        const shape = getShape(db, idPart(parts[1]));
        if (!shape) throw new HttpError(404, 'shape not found');
        send(res, 200, shape);
        return;
      }

      if (url.pathname === '/sources' && method === 'GET') {
        send(res, 200, listSources(db));
        return;
      }
      if (url.pathname === '/sources' && method === 'POST') {
        const body = await readBody(req);
        const source = insertSource(db, {
          type: text(body.type, 'type'),
          name: text(body.name, 'name'),
          meta: body.meta === undefined ? '' : text(body.meta, 'meta')
        });
        send(res, 201, source);
        return;
      }
      if (parts[0] === 'sources' && parts.length === 2 && method === 'GET') {
        const source = getSource(db, idPart(parts[1]));
        if (!source) throw new HttpError(404, 'source not found');
        send(res, 200, source);
        return;
      }
      if (parts[0] === 'sources' && parts[2] === 'fragments' && parts.length === 3) {
        const sourceId = idPart(parts[1]);
        if (method === 'GET') {
          send(res, 200, listFragments(db, sourceId));
          return;
        }
        if (method === 'POST') {
          const body = await readBody(req);
          const fragment = insertFragment(db, {
            sourceId,
            body: text(body.body, 'body'),
            region: body.region === undefined ? '' : text(body.region, 'region')
          });
          send(res, 201, fragment);
          return;
        }
      }

      if (url.pathname === '/generations' && method === 'POST') {
        const body = await readBody(req);
        const provider = body.provider === undefined ? 'local' : text(body.provider, 'provider');
        getProvider(provider);
        const result = generate(db, {
          shapeId: text(body.shapeId, 'shapeId'),
          sourceId: body.sourceId === undefined ? undefined : text(body.sourceId, 'sourceId'),
          provider
        });
        send(res, 201, result);
        return;
      }
      if (parts[0] === 'generations' && parts.length === 2 && method === 'GET') {
        const generation = getGeneration(db, idPart(parts[1]));
        if (!generation) throw new HttpError(404, 'generation not found');
        send(res, 200, generation);
        return;
      }

      if (url.pathname === '/cards' && method === 'GET') {
        const shapeId = url.searchParams.get('shapeId') ?? undefined;
        send(res, 200, listCards(db, shapeId));
        return;
      }
      if (parts[0] === 'cards' && parts.length === 3 && parts[2] === 'text' && method === 'GET') {
        const card = getCard(db, idPart(parts[1]));
        if (!card) throw new HttpError(404, 'card not found');
        const shape = getShape(db, card.shapeId);
        if (!shape) throw new HttpError(404, 'shape not found');
        send(res, 200, focus(shape, card.fields));
        return;
      }
      if (parts[0] === 'cards' && parts.length === 2 && method === 'GET') {
        const card = getCard(db, idPart(parts[1]));
        if (!card) throw new HttpError(404, 'card not found');
        send(res, 200, card);
        return;
      }

      throw new HttpError(404, 'not found');
    } catch (error) {
      const status = error instanceof HttpError
        ? error.status
        : error instanceof ShapeError ? 400 : 500;
      const message = error instanceof Error ? error.message : 'unknown error';
      send(res, status, { error: message });
    }
  });
}

const invoked = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invoked) {
  const db = openDb(process.env.BENCH_DB ?? '/tmp/bench.sqlite');
  createApp(db).listen(PORT, () => console.log(`bench listening on ${PORT}`));
}

import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { BUILTIN_SHAPE, validateShape, type Shape } from '@bench/core/shape';
import type {
  Card,
  Fragment,
  Generation,
  NewCard,
  NewGeneration,
  Repo,
  Source
} from '@bench/core/types';
import type { Db } from './client.ts';
import { cards, fragments, generations, shapes, sources } from './schema.ts';

export interface Store extends Repo {
  seed(): Promise<void>;
  listShapes(): Promise<Shape[]>;
  insertShape(input: unknown): Promise<Shape>;
  insertSource(input: { type: string; name: string; meta: string }): Promise<Source>;
  listSources(): Promise<Source[]>;
  insertFragment(input: { sourceId: string; body: string; region: string }): Promise<Fragment>;
  listCards(shapeId?: string): Promise<Card[]>;
  getCard(id: string): Promise<Card | null>;
  getGeneration(id: string): Promise<Generation | null>;
}

export function newId(): string {
  return randomUUID().slice(0, 12);
}

function rowToShape(row: typeof shapes.$inferSelect): Shape {
  return validateShape({
    id: row.id,
    name: row.name,
    voice: row.voice,
    fields: JSON.parse(row.fields) as unknown,
    rungs: JSON.parse(row.rungs) as unknown,
    maxRungs: row.maxRungs
  });
}

function rowToSource(row: typeof sources.$inferSelect): Source {
  return { id: row.id, type: row.type, name: row.name, meta: row.meta, createdAt: row.createdAt };
}

function rowToFragment(row: typeof fragments.$inferSelect): Fragment {
  return { id: row.id, sourceId: row.sourceId, body: row.body, region: row.region, ord: row.ord };
}

function rowToCard(row: typeof cards.$inferSelect): Card {
  return {
    id: row.id,
    shapeId: row.shapeId,
    fields: JSON.parse(row.fields) as Record<string, string>,
    rungs: JSON.parse(row.rungs) as string[],
    fragmentId: row.fragmentId,
    state: row.state,
    createdAt: row.createdAt
  };
}

function rowToGeneration(row: typeof generations.$inferSelect): Generation {
  return {
    id: row.id,
    shapeId: row.shapeId,
    provider: row.provider,
    status: row.status,
    produced: row.produced,
    rejected: row.rejected,
    createdAt: row.createdAt
  };
}

export function createStore(db: Db): Store {
  const getShape = async (id: string): Promise<Shape | null> => {
    const rows = await db.select().from(shapes).where(eq(shapes.id, id)).limit(1);
    const row = rows[0];
    return row ? rowToShape(row) : null;
  };

  const getSource = async (id: string): Promise<Source | null> => {
    const rows = await db.select().from(sources).where(eq(sources.id, id)).limit(1);
    const row = rows[0];
    return row ? rowToSource(row) : null;
  };

  return {
    async seed(): Promise<void> {
      const existing = await getShape(BUILTIN_SHAPE.id);
      if (existing) return;
      await db.insert(shapes).values({
        id: BUILTIN_SHAPE.id,
        name: BUILTIN_SHAPE.name,
        voice: BUILTIN_SHAPE.voice,
        fields: JSON.stringify(BUILTIN_SHAPE.fields),
        rungs: JSON.stringify(BUILTIN_SHAPE.rungs),
        maxRungs: BUILTIN_SHAPE.maxRungs
      });
    },

    getShape,

    async listShapes(): Promise<Shape[]> {
      const rows = await db.select().from(shapes);
      return rows.map(rowToShape);
    },

    async insertShape(input: unknown): Promise<Shape> {
      const shape = validateShape(input);
      await db.insert(shapes).values({
        id: shape.id,
        name: shape.name,
        voice: shape.voice,
        fields: JSON.stringify(shape.fields),
        rungs: JSON.stringify(shape.rungs),
        maxRungs: shape.maxRungs
      });
      return shape;
    },

    getSource,

    async insertSource(input: { type: string; name: string; meta: string }): Promise<Source> {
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
      await db.insert(sources).values({
        id: source.id,
        type: source.type,
        name: source.name,
        meta: source.meta,
        createdAt: source.createdAt
      });
      return source;
    },

    async listSources(): Promise<Source[]> {
      const rows = await db.select().from(sources);
      return rows.map(rowToSource);
    },

    async insertFragment(input: { sourceId: string; body: string; region: string }): Promise<Fragment> {
      if (!await getSource(input.sourceId)) throw new Error('source does not exist');
      if (!input.body?.trim() || input.body.length > 4000) throw new Error('fragment body must be 1 to 4000 characters');
      const existing = await db.select({ ord: fragments.ord }).from(fragments).where(eq(fragments.sourceId, input.sourceId));
      const fragment: Fragment = {
        id: newId(),
        sourceId: input.sourceId,
        body: input.body.trim(),
        region: (input.region ?? '').trim(),
        ord: existing.reduce((max, row) => Math.max(max, row.ord), -1) + 1
      };
      await db.insert(fragments).values({
        id: fragment.id,
        sourceId: fragment.sourceId,
        body: fragment.body,
        region: fragment.region,
        ord: fragment.ord
      });
      return fragment;
    },

    async listFragments(sourceId?: string): Promise<Fragment[]> {
      const rows = sourceId === undefined
        ? await db.select().from(fragments)
        : await db.select().from(fragments).where(eq(fragments.sourceId, sourceId));
      return rows.map(rowToFragment);
    },

    async insertCard(input: NewCard): Promise<Card> {
      if (!await getShape(input.shapeId)) throw new Error('shape does not exist');
      const card: Card = { id: newId(), ...input, createdAt: new Date().toISOString() };
      await db.insert(cards).values({
        id: card.id,
        shapeId: card.shapeId,
        fields: JSON.stringify(card.fields),
        rungs: JSON.stringify(card.rungs),
        fragmentId: card.fragmentId,
        state: card.state,
        createdAt: card.createdAt
      });
      return card;
    },

    async listCards(shapeId?: string): Promise<Card[]> {
      const rows = shapeId === undefined
        ? await db.select().from(cards)
        : await db.select().from(cards).where(eq(cards.shapeId, shapeId));
      return rows.map(rowToCard);
    },

    async getCard(id: string): Promise<Card | null> {
      const rows = await db.select().from(cards).where(eq(cards.id, id)).limit(1);
      const row = rows[0];
      return row ? rowToCard(row) : null;
    },

    async insertGeneration(input: NewGeneration): Promise<Generation> {
      const generation: Generation = { id: newId(), ...input, createdAt: new Date().toISOString() };
      await db.insert(generations).values({
        id: generation.id,
        shapeId: generation.shapeId,
        provider: generation.provider,
        status: generation.status,
        produced: generation.produced,
        rejected: generation.rejected,
        createdAt: generation.createdAt
      });
      return generation;
    },

    async getGeneration(id: string): Promise<Generation | null> {
      const rows = await db.select().from(generations).where(eq(generations.id, id)).limit(1);
      const row = rows[0];
      return row ? rowToGeneration(row) : null;
    }
  };
}

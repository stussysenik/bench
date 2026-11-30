import { validateCard, ShapeError, type Shape } from './shape.ts';
import {
  getShape,
  getSource,
  insertCard,
  insertGeneration,
  listFragments,
  type Card,
  type Db,
  type Fragment,
  type Generation,
  type Source
} from './db.ts';

export interface Draft {
  fields: Record<string, string>;
  rungs: string[];
  fragmentId: string;
}

export interface GenerateInput {
  shape: Shape;
  items: Array<{ fragment: Fragment; source: Source }>;
}

export interface Provider {
  name: string;
  produce(input: GenerateInput): Draft[];
}

export const localProvider: Provider = {
  name: 'local',
  produce({ shape, items }) {
    return items.map(({ fragment, source }) => {
      const region = fragment.region || `fragment ${fragment.ord + 1}`;
      const prompt = shape.voice === 'question'
        ? `What does the source state about ${region}?`
        : shape.voice === 'noun'
          ? `Claim about ${region}`
          : `State the claim about ${region}`;
      const fields: Record<string, string> = {};
      for (const field of shape.fields) {
        if (field.kind === 'prompt') fields.prompt = prompt;
        else if (field.kind === 'answer') fields.answer = fragment.body;
        else if (field.kind === 'face') fields.face = region;
        else fields.clue = `${source.name} · ${region}`;
      }
      return {
        fields,
        rungs: shape.rungs.slice(0, Math.min(shape.maxRungs, 2)),
        fragmentId: fragment.id
      };
    });
  }
};

const providers: Record<string, Provider> = { local: localProvider };

export function registerProvider(name: string, provider: Provider): void {
  if (!/^[a-z0-9-]{1,40}$/.test(name)) throw new Error('provider name must be a lowercase slug');
  if (name !== provider.name) throw new Error('provider name must match its registration key');
  providers[name] = provider;
}

export function getProvider(name: string): Provider {
  const provider = providers[name];
  if (!provider) throw new Error(`unknown provider ${name}`);
  return provider;
}

export interface GenerateResult {
  generation: Generation;
  cards: Card[];
  rejected: number;
}

export function generate(db: Db, input: {
  shapeId: string;
  sourceId?: string;
  provider?: string;
}): GenerateResult {
  const shape = getShape(db, input.shapeId);
  if (!shape) throw new Error('shape does not exist');
  const provider = getProvider(input.provider ?? 'local');

  const items = listFragments(db, input.sourceId).flatMap(fragment => {
    const source = getSource(db, fragment.sourceId);
    return source ? [{ fragment, source }] : [];
  });
  const drafts = provider.produce({ shape, items });

  const cards: Card[] = [];
  let rejected = 0;
  for (const draft of drafts) {
    try {
      validateCard(shape, draft.fields, draft.rungs);
    } catch (error) {
      if (error instanceof ShapeError) {
        rejected += 1;
        continue;
      }
      throw error;
    }
    cards.push(insertCard(db, {
      shapeId: shape.id,
      fields: draft.fields,
      rungs: draft.rungs,
      fragmentId: draft.fragmentId,
      state: 'ready'
    }));
  }

  const generation = insertGeneration(db, {
    shapeId: shape.id,
    provider: provider.name,
    status: cards.length > 0 ? 'complete' : 'empty',
    produced: cards.length,
    rejected
  });
  return { generation, cards, rejected };
}

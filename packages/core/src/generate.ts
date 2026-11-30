import { validateCard, ShapeError, type Shape } from './shape.ts';
import type {
  Card,
  Draft,
  Fragment,
  GenerateInput,
  Generation,
  Provider,
  Repo,
  Source
} from './types.ts';

export const localProvider: Provider = {
  name: 'local',
  produce({ shape, items }: GenerateInput): Draft[] {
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

export async function generate(repo: Repo, input: {
  shapeId: string;
  sourceId?: string;
  provider?: string;
}): Promise<GenerateResult> {
  const shape = await repo.getShape(input.shapeId);
  if (!shape) throw new Error('shape does not exist');
  const provider = getProvider(input.provider ?? 'local');

  const fragments = await repo.listFragments(input.sourceId);
  const linked = await Promise.all(fragments.map(async (fragment: Fragment) => {
    const source: Source | null = await repo.getSource(fragment.sourceId);
    return source ? { fragment, source } : null;
  }));
  const items = linked.filter((item): item is { fragment: Fragment; source: Source } => item !== null);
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
    cards.push(await repo.insertCard({
      shapeId: shape.id,
      fields: draft.fields,
      rungs: draft.rungs,
      fragmentId: draft.fragmentId,
      state: 'ready'
    }));
  }

  const generation = await repo.insertGeneration({
    shapeId: shape.id,
    provider: provider.name,
    status: cards.length > 0 ? 'complete' : 'empty',
    produced: cards.length,
    rejected
  });
  return { generation, cards, rejected };
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUILTIN_SHAPE, focus, ShapeError, validateShape, type Shape } from '../src/shape.ts';
import { generate, registerProvider } from '../src/generate.ts';
import type {
  Card,
  Fragment,
  Generation,
  NewCard,
  NewGeneration,
  Repo,
  Source
} from '../src/types.ts';

class FakeRepo implements Repo {
  shapes = new Map<string, Shape>();
  sources = new Map<string, Source>();
  fragments: Fragment[] = [];
  cards: Card[] = [];
  generations: Generation[] = [];
  private seq = 0;

  constructor() {
    this.shapes.set(BUILTIN_SHAPE.id, BUILTIN_SHAPE);
  }

  async getShape(id: string): Promise<Shape | null> {
    return this.shapes.get(id) ?? null;
  }

  async listFragments(sourceId?: string): Promise<Fragment[]> {
    return this.fragments.filter(f => sourceId === undefined || f.sourceId === sourceId);
  }

  async getSource(id: string): Promise<Source | null> {
    return this.sources.get(id) ?? null;
  }

  async insertCard(input: NewCard): Promise<Card> {
    const card: Card = { id: `c${++this.seq}`, ...input, createdAt: '2026-11-30T00:00:00.000Z' };
    this.cards.push(card);
    return card;
  }

  async insertGeneration(input: NewGeneration): Promise<Generation> {
    const generation: Generation = { id: `g${++this.seq}`, ...input, createdAt: '2026-11-30T00:00:00.000Z' };
    this.generations.push(generation);
    return generation;
  }
}

function seed(repo: FakeRepo, body = 'Haemoglobin carries oxygen'): void {
  repo.sources.set('s1', { id: 's1', type: 'pdf', name: 'lecture-04.pdf', meta: '', createdAt: '' });
  repo.fragments.push({ id: 'f1', sourceId: 's1', body, region: 'p8', ord: 0 });
}

test('shape validation holds the end form before any input', () => {
  assert.equal(validateShape(BUILTIN_SHAPE).voice, 'question');
  assert.throws(() => validateShape({ ...BUILTIN_SHAPE, maxRungs: 4 }), ShapeError);
  assert.throws(() => validateShape({
    ...BUILTIN_SHAPE,
    fields: [BUILTIN_SHAPE.fields[0], BUILTIN_SHAPE.fields[0], BUILTIN_SHAPE.fields[2]]
  }), ShapeError);
  assert.throws(() => validateShape({
    ...BUILTIN_SHAPE,
    fields: BUILTIN_SHAPE.fields.filter(f => f.kind !== 'prompt')
  }), ShapeError);
});

test('focus returns exactly one necessary text', () => {
  assert.deepEqual(
    focus(BUILTIN_SHAPE, { prompt: 'What carries oxygen?', answer: 'Haemoglobin' }),
    { field: 'prompt', text: 'What carries oxygen?' }
  );
  assert.deepEqual(
    focus(BUILTIN_SHAPE, { answer: 'Haemoglobin' }),
    { field: 'answer', text: 'Haemoglobin' }
  );
});

test('generation projects fragments through the shape and records provenance', async () => {
  const repo = new FakeRepo();
  seed(repo);
  const result = await generate(repo, { shapeId: 'default' });
  assert.equal(result.cards.length, 1);
  assert.equal(result.rejected, 0);
  const card = result.cards[0];
  assert.ok(card);
  assert.equal(card.shapeId, 'default');
  assert.equal(card.fragmentId, 'f1');
  assert.equal(card.fields.answer, 'Haemoglobin carries oxygen');
  assert.match(card.fields.prompt ?? '', /\?$/);
  assert.deepEqual(card.rungs, ['Recall', 'Use']);
  assert.equal(result.generation.status, 'complete');
});

test('the shape gate rejects output that breaks its text budget', async () => {
  const repo = new FakeRepo();
  const narrow = validateShape({
    ...BUILTIN_SHAPE,
    id: 'narrow',
    name: 'Narrow',
    fields: BUILTIN_SHAPE.fields.map(f => f.kind === 'answer' ? { ...f, maxChars: 8 } : f)
  });
  repo.shapes.set('narrow', narrow);
  seed(repo, 'a much longer answer than eight characters');
  const result = await generate(repo, { shapeId: 'narrow' });
  assert.equal(result.cards.length, 0);
  assert.equal(result.rejected, 1);
  assert.equal(result.generation.status, 'empty');
});

test('a provider can be registered for ai without touching the model', async () => {
  const repo = new FakeRepo();
  seed(repo);
  registerProvider('remote', { name: 'remote', produce: () => [] });
  const result = await generate(repo, { shapeId: 'default', provider: 'remote' });
  assert.equal(result.generation.provider, 'remote');
  assert.equal(result.cards.length, 0);
});

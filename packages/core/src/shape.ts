export type FieldKind = 'prompt' | 'face' | 'answer' | 'clue';
export type Voice = 'question' | 'noun' | 'command';

export interface ShapeField {
  kind: FieldKind;
  label: string;
  required: boolean;
  maxChars: number;
}

export interface Shape {
  id: string;
  name: string;
  voice: Voice;
  fields: ShapeField[];
  rungs: string[];
  maxRungs: number;
}

export const BUILTIN_SHAPE: Shape = {
  id: 'default',
  name: 'Default card',
  voice: 'question',
  fields: [
    { kind: 'prompt', label: 'Prompt', required: true, maxChars: 120 },
    { kind: 'face', label: 'Face', required: false, maxChars: 80 },
    { kind: 'answer', label: 'Answer', required: true, maxChars: 160 },
    { kind: 'clue', label: 'Clue', required: false, maxChars: 120 }
  ],
  rungs: ['Recall', 'Use', 'Teach'],
  maxRungs: 3
};

const KINDS: readonly FieldKind[] = ['prompt', 'face', 'answer', 'clue'];
const VOICES: readonly Voice[] = ['question', 'noun', 'command'];

export class ShapeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ShapeError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function validateShape(input: unknown): Shape {
  if (!isRecord(input)) throw new ShapeError('shape must be an object');

  const { id, name, voice, fields, rungs, maxRungs } = input;
  if (typeof id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(id)) {
    throw new ShapeError('id must be a lowercase slug of 1 to 40 characters');
  }
  if (typeof name !== 'string' || !name.trim() || name.length > 80) {
    throw new ShapeError('name must be 1 to 80 characters');
  }
  if (typeof voice !== 'string' || !VOICES.includes(voice as Voice)) {
    throw new ShapeError('voice must be question, noun or command');
  }
  if (!Array.isArray(fields) || fields.length === 0) {
    throw new ShapeError('fields must be a non-empty array');
  }

  const seen = new Set<FieldKind>();
  const parsedFields: ShapeField[] = fields.map((raw: unknown) => {
    if (!isRecord(raw)) throw new ShapeError('each field must be an object');
    if (typeof raw.kind !== 'string' || !KINDS.includes(raw.kind as FieldKind)) {
      throw new ShapeError('unknown field kind');
    }
    const kind = raw.kind as FieldKind;
    if (seen.has(kind)) throw new ShapeError(`duplicate field ${kind}`);
    seen.add(kind);
    if (typeof raw.label !== 'string' || !raw.label.trim() || raw.label.length > 40) {
      throw new ShapeError('field label must be 1 to 40 characters');
    }
    if (typeof raw.required !== 'boolean') {
      throw new ShapeError('field required must be a boolean');
    }
    if (!Number.isInteger(raw.maxChars) || (raw.maxChars as number) < 8 || (raw.maxChars as number) > 400) {
      throw new ShapeError('field maxChars must be between 8 and 400');
    }
    return {
      kind,
      label: raw.label.trim(),
      required: raw.required,
      maxChars: raw.maxChars as number
    };
  });

  if (!parsedFields.some(f => f.kind === 'prompt' && f.required)) {
    throw new ShapeError('a shape needs a required prompt');
  }
  if (!parsedFields.some(f => f.kind === 'answer')) {
    throw new ShapeError('a shape needs an answer field');
  }

  if (!Array.isArray(rungs) || rungs.length === 0 || rungs.length > 5) {
    throw new ShapeError('rungs must hold 1 to 5 levels');
  }
  const parsedRungs = rungs.map((raw: unknown) => {
    if (typeof raw !== 'string' || !raw.trim() || raw.length > 24) {
      throw new ShapeError('each rung must be 1 to 24 characters');
    }
    return raw.trim();
  });
  if (new Set(parsedRungs).size !== parsedRungs.length) {
    throw new ShapeError('rungs must be unique');
  }
  if (!Number.isInteger(maxRungs) || (maxRungs as number) < 1 || (maxRungs as number) > parsedRungs.length) {
    throw new ShapeError('maxRungs must be between 1 and the number of rungs');
  }

  return {
    id,
    name: name.trim(),
    voice: voice as Voice,
    fields: parsedFields,
    rungs: parsedRungs,
    maxRungs: maxRungs as number
  };
}

export function validateCard(shape: Shape, fields: Record<string, string>, rungs: string[]): void {
  for (const [key, value] of Object.entries(fields)) {
    if (!shape.fields.some(f => f.kind === key)) throw new ShapeError(`unknown field ${key}`);
    if (typeof value !== 'string') throw new ShapeError(`${key} must be text`);
  }
  for (const field of shape.fields) {
    const value = fields[field.kind] ?? '';
    if (field.required && !value.trim()) throw new ShapeError(`${field.kind} is required`);
    if (value.length > field.maxChars) {
      throw new ShapeError(`${field.kind} exceeds ${field.maxChars} characters`);
    }
  }
  const prompt = (fields.prompt ?? '').trim();
  if (shape.voice === 'question' && !prompt.endsWith('?')) {
    throw new ShapeError('question voice requires a prompt ending in a question mark');
  }
  if (shape.voice !== 'question' && prompt.endsWith('?')) {
    throw new ShapeError('this voice does not allow a question prompt');
  }
  if (rungs.length < 1 || rungs.length > shape.maxRungs) {
    throw new ShapeError(`rungs must hold 1 to ${shape.maxRungs} levels`);
  }
  if (new Set(rungs).size !== rungs.length) throw new ShapeError('rungs must be unique');
  if (rungs.some(r => !shape.rungs.includes(r))) throw new ShapeError('unknown rung');
}

export function focus(shape: Shape, fields: Record<string, string>): { field: FieldKind; text: string } {
  const order: FieldKind[] = ['prompt', 'answer', 'face', 'clue'];
  for (const kind of order) {
    if (!shape.fields.some(f => f.kind === kind)) continue;
    const text = (fields[kind] ?? '').trim();
    if (text) return { field: kind, text };
  }
  throw new ShapeError('card has no text to show');
}
